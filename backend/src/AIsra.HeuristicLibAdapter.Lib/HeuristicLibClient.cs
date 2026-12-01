using HEAL.HeuristicLib.Encodings.SymbolicExpressions;
using AIsra.Common.Dtos;
using AIsra.Common.Random;
using AIsra.HeuristicLibAdapter.Lib.Runners;

namespace AIsra.HeuristicLibAdapter.Lib;

public sealed class HeuristicLibClient(IRng rng) : IHeuristicLibClient
{
    public Task<double[]> RunBenchmarkAsync(BenchmarkHyperparametersDto dto, CancellationToken ct)
        => BenchmarkRunner.RunAsync(dto, rng.Next(), ct);

    public async Task<string> RunSymRegAsync(SymbolicRegressionRequestDto dto, CancellationToken ct)
        => (await SymRegRunner.RunAsync(dto, rng.Next(), ct)).ToInfixString();

    public void Dispose()
    {
    }
}
