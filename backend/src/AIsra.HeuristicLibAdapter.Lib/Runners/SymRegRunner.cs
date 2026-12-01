using HEAL.HeuristicLib.Algorithms;
using HEAL.HeuristicLib.Data;
using HEAL.HeuristicLib.Encodings.SymbolicExpressions;
using HEAL.HeuristicLib.Execution;
using HEAL.HeuristicLib.MachineLearning;
using HEAL.HeuristicLib.Operators;
using HEAL.HeuristicLib.Problems.MachineLearning;
using HEAL.HeuristicLib.Random;
using AIsra.Common.Dtos;
using AIsra.Common.Enums;
using AIsra.HeuristicLibAdapter.Lib.Exceptions;

namespace AIsra.HeuristicLibAdapter.Lib.Runners;

public static class SymRegRunner
{
    public static async Task<ExpressionTree> RunAsync(
        SymbolicRegressionRequestDto dto,
        int? seed,
        CancellationToken ct
    )
    {
        var trainingData = CreateTrainingData(dto.Dataset);

        var searchSpace = new ExpressionTreeSearchSpace(
            dto.Hyperparameters.SearchSpace.TreeLength,
            dto.Hyperparameters.SearchSpace.TreeDepth,
            CreateSymbols(dto)
        );

        var problem = new SymbolicRegressionProblem(
            trainingData,
            new PearsonR2Metric(),
            searchSpace,
            useLinearScaling: true
        )
        {
            Concurrency = ExecutionConcurrency.Concurrent(Environment.ProcessorCount * 3 / 4),
        };

        var algorithm = GeneticAlgorithm.For(
            problem,
            creator: new ProbabilisticTreeCreator(),
            crossover: new SubtreeCrossover(),
            mutator: PipelineMutator.Create(CreateMutators(dto.Hyperparameters.Mutators)),
            refiner: CreateRefiner(dto.Hyperparameters.ParameterOptimizationIterations, trainingData),
            populationSize: dto.Hyperparameters.Base.PopulationSize,
            maximumGenerations: dto.Hyperparameters.Base.MaxIterations
        );

        var state = await algorithm.RunToCompletionAsync(
            problem,
            RandomNumberGenerator.Create(seed ?? Random.Shared.Next()),
            ct: ct
        );

        return state.Population.EvaluatedCandidates
                       .MinBy(c => c.ObjectiveVector, problem.Objective.TotalOrderComparer)?.Candidate
                   ?? throw new HeuristicAlgorithmException("Algorithm did not produce any solutions.");
    }

    private static RegressionData CreateTrainingData(SymbolicRegressionDatasetDto dataset)
    {
        var columns = dataset.VariableNames
            .Select((name, column) => Series<double>.FromOwnedArray(name, dataset.Data.Select(row => row[column]).ToArray()))
            .ToArray();

        var target = columns.Single(c => c.Name == dataset.TargetVariableName);
        var inputs = new DataFrame(columns.Where(c => c != target));

        return new RegressionData(inputs, target);
    }

    private static Symbol[] CreateSymbols(SymbolicRegressionRequestDto dto)
    {
        var variableNames = dto.AllowedSymbols.Variables.Any(s => s.Trim() == "*")
            ? dto.Dataset.VariableNames.Except([dto.Dataset.TargetVariableName]).ToArray()
            : dto.AllowedSymbols.Variables;

        return
        [
            .. dto.AllowedSymbols.Symbols.Select(s => s switch
            {
                SymbolType.Addition => (Symbol)Symbols.Addition,
                SymbolType.Subtraction => Symbols.Subtraction,
                SymbolType.Multiplication => Symbols.Multiplication,
                SymbolType.Division => Symbols.Division,
                SymbolType.Number => Symbols.Constant(),
                SymbolType.SquareRoot => Symbols.SquareRoot,
                SymbolType.Logarithm => Symbols.Logarithm,
                SymbolType.Exponential => Symbols.Exponential,
                _ => throw new ArgumentOutOfRangeException(nameof(s), s, null),
            }),
            Symbols.Variable(variableNames),
        ];
    }

    private static IOperator<Mutation, ExpressionTree>[] CreateMutators(IEnumerable<Mutator> mutators)
        =>
        [
            .. mutators.Select(m => (IOperator<Mutation, ExpressionTree>)(m switch
            {
                Mutator.ChangeNodeTypeManipulation => new NodeReplacementMutator(),
                Mutator.FullTreeShaker => new LocalPerturbationMutator(LocalPerturbationTargets.All),
                Mutator.OnePointShaker => new LocalPerturbationMutator(LocalPerturbationTargets.One),
                Mutator.RemoveBranchManipulation => new ShrinkSubtreeMutator(),
                Mutator.ReplaceBranchManipulation => new SubtreeMutator(),
                _ => throw new ArgumentOutOfRangeException(nameof(m), m, null),
            })),
        ];

    private static NumericParameterFittingRefiner? CreateRefiner(int iterations, RegressionData trainingData)
        => iterations > 0
            ? new NumericParameterFittingRefiner { MaximumIterations = iterations, FittingData = trainingData }
            : null;

    /// <summary>
    /// The problem only applies linear scaling while evaluating fitness, so the scaling has to be added to the
    /// returned tree explicitly for it to predict on the target's scale.
    /// </summary>
    private static ExpressionTree WithLinearScaling(ExpressionTree tree, RegressionData trainingData)
    {
        var (slope, intercept) = tree.ToRegressor().FitLinearScaling(trainingData).Parameters;

        return new ExpressionTree(
            new BinaryExpressionNode(
                Symbols.Addition,
                new BinaryExpressionNode(Symbols.Multiplication, tree.Root, CreateConstant(slope)),
                CreateConstant(intercept)
            )
        );
    }

    private static NumericConstantExpressionNode CreateConstant(double value) => new(Symbols.Constant(), value);
}
