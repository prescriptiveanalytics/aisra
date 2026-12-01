using HEAL.HeuristicLib.Encodings.SymbolicExpressions;

namespace AIsra.Web.Services.Modeling;

public interface IModelService
{
    int ActiveModelId { get; }
    event Action<int>? ActiveModelChanged;
    Task<ExpressionTree?> GetBaseModelAsync(CancellationToken ct);
    Task<ExpressionTree> GetResidualModelAsync(int? modelId, CancellationToken ct);
    Task<ExpressionTree?> GetCombinedModelAsync(int? modelId, CancellationToken ct);
    void SetActiveModel(int modelId);
}
