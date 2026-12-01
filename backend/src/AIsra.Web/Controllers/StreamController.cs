using System.Text.Json;
using System.Threading.Channels;
using AIsra.Web.Dtos;
using AIsra.Web.Services;
using AIsra.Web.Services.Chat;
using AIsra.Web.Services.Data;
using AIsra.Web.Services.Modeling;
using AIsra.Web.Services.Persistence;
using HEAL.HeuristicLib.Encodings.SymbolicExpressions;
using Microsoft.AspNetCore.Mvc;

namespace AIsra.Web.Controllers;

[ApiController]
[Route("")]
public sealed class StreamController(
    ApplicationEventStream llmStream,
    ILlmClient llmClient,
    IDataClient dataClient,
    IDataAggregator dataAggregator,
    IDataStorage dataStorage,
    IModelService modelService,
    IModelAnalyzer modelAnalyzer,
    Settings features
) : ControllerBase
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
    };

    /// <summary>
    /// SSE endpoint for streaming LLM responses.
    /// </summary>
    [HttpGet("token-stream")]
    public async Task TokenStream()
    {
        Response.Headers.Append("Content-Type", "text/event-stream");
        Response.Headers.Append("Cache-Control", "no-cache");

        var channel = Channel.CreateUnbounded<string>();

        llmStream.OnMessage += Handler;

        Handler(llmClient.AgentIsBusy ? EventType.Started : EventType.Done, null);

        try
        {
            await foreach (var msg in channel.Reader.ReadAllAsync(HttpContext.RequestAborted))
            {
                await Response.WriteAsync(msg, HttpContext.RequestAborted);
                await Response.Body.FlushAsync(HttpContext.RequestAborted);
            }
        }
        finally
        {
            llmStream.OnMessage -= Handler;
        }

        return;

        void Handler(EventType type, string? msg)
        {
            var data = msg is null ? "" : JsonSerializer.Serialize(new EventDto
            {
                Message = msg,
            }, JsonOptions);

            channel.Writer.TryWrite(
                $"""
                 event: {type.ToString().ToLowerInvariant()}
                 data: {data}


                 """
            );
        }
    }

    /// <summary>
    /// SSE endpoint for streaming model metrics like quality and feature importance.
    /// </summary>
    /// <param name="modelId">The ID of the model to evaluate, or <see langword="null"/> to use the active model.</param>
    [HttpGet("metrics-stream")]
    public async Task MetricsStream([FromQuery] int? modelId = null)
    {
        Response.Headers.Append("Content-Type", "text/event-stream");
        Response.Headers.Append("Cache-Control", "no-cache");

        var channel = Channel.CreateUnbounded<ModelMetricsDto>();
        var eventChannel = Channel.CreateUnbounded<double[]>();

        HttpContext.RequestAborted.Register(() =>
        {
            channel.Writer.TryComplete();
            eventChannel.Writer.TryComplete();
        });

        dataAggregator.DataAggregated += Handler;

        Task.Factory.StartNew(async () =>
        {
            try
            {
                const int limit = 50;
                const int minForMetricsComputation = 20;

                await foreach (var _ in eventChannel.Reader.ReadAllAsync(HttpContext.RequestAborted))
                {
                    var recentData = await dataStorage
                        .GetLastDataAsync(limit)
                        .Select(x => x.Item2)
                        .ToArrayAsync(cancellationToken: HttpContext.RequestAborted);

                    if (recentData.Length < minForMetricsComputation)
                    {
                        continue;
                    }

                    var combinedModel =
                        await modelService.GetCombinedModelAsync(modelId, HttpContext.RequestAborted);

                    if (combinedModel is null)
                    {
                        continue;
                    }

                    channel.Writer.TryWrite(ComputeModelMetrics(recentData, combinedModel));
                }
            }
            catch (OperationCanceledException)
            {
            }
        }, HttpContext.RequestAborted, TaskCreationOptions.LongRunning, TaskScheduler.Default).Unwrap().Forget();

        try
        {
            await foreach (var quality in channel.Reader.ReadAllAsync(HttpContext.RequestAborted))
            {
                await Response.WriteAsync($"data: {
                    JsonSerializer.Serialize(quality, JsonOptions)
                }\n\n", HttpContext.RequestAborted);
                await Response.Body.FlushAsync(HttpContext.RequestAborted);
            }
        }
        finally
        {
            dataAggregator.DataAggregated -= Handler;
        }

        return;

        void Handler(object? sender, double[] e)
        {
            eventChannel.Writer.TryWrite(e);
        }

        ModelMetricsDto ComputeModelMetrics(double[][] data, ExpressionTree combinedModel)
        {
            Span<double> featureImportanceValues = stackalloc double[data[0].Length - 1];
            modelAnalyzer.CalculatePermutationFeatureImportances(featureImportanceValues, combinedModel, data);

            FeatureImportanceDto[]? featureImportances = null;

            if (features.FeatureImportance && data.Length >= 50)
            {
                featureImportances = new FeatureImportanceDto[data[0].Length - 1];

                for (var i = 0; i < featureImportanceValues.Length; i++)
                {
                    featureImportances[i] = new FeatureImportanceDto
                    {
                        Feature = i == data[0].Length - 1 ? "y" : $"x{i + 1}",
                        Importance = (float)featureImportanceValues[i],
                    };
                }
            }

            return new ModelMetricsDto
            {
                Quality = (float)modelAnalyzer.EvaluateQuality(combinedModel, data.Take(20).ToArray()),
                FeatureImportances = featureImportances,
            };
        }
    }

    [HttpGet("current-model")]
    public async Task CurrentModelStream(CancellationToken ct)
    {
        Response.Headers.Append("Content-Type", "text/event-stream");
        Response.Headers.Append("Cache-Control", "no-cache");

        var channel = Channel.CreateUnbounded<string>();

        modelService.ActiveModelChanged += Handler;

        var baseModel = await modelService.GetBaseModelAsync(ct);
        channel.Writer.TryWrite(baseModel is null ? "null" : modelService.ActiveModelId.ToString());

        try
        {
            await foreach (var id in channel.Reader.ReadAllAsync(ct))
            {
                await Response.WriteAsync($"data: {id}\n\n", ct);
                await Response.Body.FlushAsync(ct);
            }
        }
        finally
        {
            modelService.ActiveModelChanged -= Handler;
        }

        void Handler(int id)
        {
            channel.Writer.TryWrite(id.ToString());
        }
    }

    [HttpGet("data-stream")]
    public async Task DataStream()
    {
        Response.Headers.Append("Content-Type", "text/event-stream");
        Response.Headers.Append("Cache-Control", "no-cache");

        var channel = Channel.CreateUnbounded<DataPointDto>();

        dataClient.DataReceived += Handler;

        try
        {
            await foreach (var data in channel.Reader.ReadAllAsync(HttpContext.RequestAborted))
            {
                await Response.WriteAsync($"data: {JsonSerializer.Serialize(data, JsonOptions)}\n\n",
                    HttpContext.RequestAborted);
                await Response.Body.FlushAsync(HttpContext.RequestAborted);
            }
        }
        finally
        {
            dataClient.DataReceived -= Handler;
        }

        return;

        void Handler(object? sender, DataPointDto e)
        {
            channel.Writer.TryWrite(e);
        }
    }
}
