using AIsra.Common.Dtos;
using AIsra.HeuristicLibAdapter.Lib.Exceptions;
using AIsra.HeuristicLibAdapter.Lib.Heuristic;
using HEAL.HeuristicLib.Algorithms;
using HEAL.HeuristicLib.Encodings.RealVectors;
using HEAL.HeuristicLib.Objectives;
using HEAL.HeuristicLib.Problems;
using HEAL.HeuristicLib.Random;

namespace AIsra.HeuristicLibAdapter.Lib.Runners;

public static class BenchmarkRunner
{
    private static BoundedRealVectorSearchSpace GetSpace(TestFunction func) => new(func.Dimension, func.Min, func.Max);

    private static FuncProblem<RealVector, BoundedRealVectorSearchSpace> GetProblem(TestFunction func)
        => new(func.Evaluate, GetSpace(func), SingleObjective.Create(func.Objective));

    private static GeneticAlgorithm<RealVector> BuildAlgorithm(BenchmarkHyperparametersDto dto)
        => GeneticAlgorithm.Create(
            creator: new UniformDistributedCreator(),
            crossover: new AlphaBetaBlendCrossover(),
            mutator: new GaussianMutator(dto.MutationRate, dto.MutationStrength),
            populationSize: dto.Problem.PopulationSize,
            maximumGenerations: dto.Problem.MaxIterations
        );

    public static async Task<double[]> RunAsync(BenchmarkHyperparametersDto dto, int? seed, CancellationToken ct)
    {
        var func = TestFunction.FromType(dto.Function, dto.Dimensions);

        if (func is null)
        {
            throw new InvalidFunctionException();
        }

        var alg = BuildAlgorithm(dto);
        var problem = GetProblem(func);
        var result = await alg.RunToCompletionAsync(problem, RandomNumberGenerator.Create(seed ?? Random.Shared.Next()), ct: ct);

        return result.Population.EvaluatedCandidates
                   .MinBy(s => s.ObjectiveVector, problem.Objective.TotalOrderComparer)?.Candidate.ToArray()
               ?? throw new HeuristicAlgorithmException("Algorithm did not produce any solutions.");
    }
}
