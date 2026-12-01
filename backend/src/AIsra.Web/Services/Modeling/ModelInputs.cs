using HEAL.HeuristicLib.Data;

namespace AIsra.Web.Services.Modeling;

internal static class ModelInputs
{
    /// <summary>
    /// Creates the model inputs <c>x1</c> to <c>xn</c> from data rows whose last column is the target.
    /// </summary>
    public static DataFrame FromRows(double[][] rows)
        => new(
            Enumerable.Range(0, rows[0].Length - 1)
                .Select(column => Series<double>.FromOwnedArray($"x{column + 1}", rows.Select(row => row[column]).ToArray()))
        );
}
