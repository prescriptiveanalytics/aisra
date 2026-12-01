using AIsra.Web.Services.Persistence;
using AIsra.Web.Services.Reset;
using HEAL.HeuristicLib.Encodings.SymbolicExpressions;

namespace AIsra.Web.Services.Modeling;

public sealed class ModelService(IModelStorage modelStorage) : IModelService, IResettable
{
    private const int DefaultActiveModelId = 1;

    private int activeModelId = DefaultActiveModelId;

    public int ActiveModelId => activeModelId;

    public event Action<int>? ActiveModelChanged;

    public async Task<ExpressionTree?> GetBaseModelAsync(CancellationToken ct)
    {
        var modelString = await modelStorage.GetBaseModelAsync();
        return modelString == null ? null : InfixExpressionParser.Parse(modelString);
    }

    public void SetActiveModel(int modelId)
    {
        activeModelId = modelId;
        ActiveModelChanged?.Invoke(modelId);
    }

    public async Task<ExpressionTree?> GetCombinedModelAsync(int? modelId, CancellationToken ct)
    {
        var idToUse = modelId ?? activeModelId;

        var baseModelTask = modelStorage.GetBaseModelAsync();
        var residualModelTask = modelStorage.GetResidualModelAsync(idToUse);

        await Task.WhenAll(baseModelTask, residualModelTask);

        var baseString = baseModelTask.Result;
        var residualString = residualModelTask.Result ?? "0";

        if (baseString is null)
        {
            return null;
        }

        return InfixExpressionParser.Parse($"({baseString}) + ({residualString})");
    }

    public Task ResetAsync(CancellationToken ct)
    {
        activeModelId = DefaultActiveModelId;

        return Task.CompletedTask;
    }

    public async Task<ExpressionTree> GetResidualModelAsync(int? modelId, CancellationToken ct)
    {
        var idToUse = modelId ?? activeModelId;
        var residualString = await modelStorage.GetResidualModelAsync(idToUse);

        return InfixExpressionParser.Parse(residualString ?? "0");
    }
}
