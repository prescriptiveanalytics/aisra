using HEAL.HeuristicLib.Encodings.SymbolicExpressions;

namespace AIsra.Web.Services.Modeling;

public interface IModelAnalyzer
{
    double EvaluateQuality(ExpressionTree model, double[][] data);

    /// <summary>
    /// Evaluates the model quality over time using a sliding window.
    /// </summary>
    IReadOnlyList<double> EvaluateQualityOverTime(ExpressionTree model, double[][] data, int windowSize);

    void CalculatePermutationFeatureImportances(
        Span<double> featureImportances,
        ExpressionTree model,
        double[][] data,
        int numPermutations = 5
    );
}
