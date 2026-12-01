using Grpc.Core;
using AIsra.HeuristicLibWeb.Grpc.Proto;
using HEAL.HeuristicLib.Encodings.SymbolicExpressions;
using AIsra.Common.Random;
using AIsra.Common.Threading;
using AIsra.HeuristicLibAdapter.Lib.Runners;
using AIsra.HeuristicLibWeb.Grpc.Mapping;

namespace AIsra.HeuristicLibWeb.Server.Grpc;

public sealed class HeuristicService(IRng rng, ICancellationTokenProvider ctp) : GrpcHeuristicService.GrpcHeuristicServiceBase
{
    public override async Task<GrpcBenchmarkSolution> RunBenchmark(GrpcFuncProblem request, ServerCallContext context)
    {
        try
        {
            var solution = new GrpcBenchmarkSolution();
            solution.Values.AddRange(await BenchmarkRunner.RunAsync(request.ToDto(), rng.Next(), ctp.Token));

            return solution;
        }
        catch (Exception ex)
        {
            throw new RpcException(new Status(StatusCode.Internal,
                $"An error occurred while running the benchmark: {ex.Message}"));
        }
    }

    public override async Task<GrpcSymbolicRegressionSolution> Fit(
        GrpcSymbolicRegressionHyperparameters request,
        ServerCallContext context
    )
    {
        try
        {
            return new GrpcSymbolicRegressionSolution
            {
                Expression = (await SymRegRunner.RunAsync(request.ToDto(), rng.Next(), ctp.Token)).ToInfixString(),
            };
        }
        catch (Exception ex)
        {
            throw new RpcException(new Status(StatusCode.Internal,
                $"An error occurred while running symbolic regression: {ex.Message}"));
        }
    }
}
