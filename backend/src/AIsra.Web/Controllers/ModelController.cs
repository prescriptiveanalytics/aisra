using AIsra.Web.Dtos;
using AIsra.Web.Services.Persistence;
using Microsoft.AspNetCore.Mvc;

namespace AIsra.Web.Controllers;

[ApiController]
[Route("models")]
public sealed class ModelController(IModelStorage modelStore) : ControllerBase
{
    [HttpGet]
    public IAsyncEnumerable<SymbolicRegressionModelDto> GetAllModels()
        => modelStore.GetAllResidualModelsAsync();

    /// <summary>
    /// Gets the base model's expression, which the frontend writes out above the residual model.
    /// </summary>
    [HttpGet("base")]
    public async Task<IActionResult> GetBaseModel()
    {
        var model = await modelStore.GetBaseModelAsync();
        return model is null ? NotFound() : Ok(new { model });
    }
}
