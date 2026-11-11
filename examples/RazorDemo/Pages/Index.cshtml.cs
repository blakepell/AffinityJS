using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.RazorPages;

namespace RazorDemo.Pages;

/// <summary>
/// Supplies initial browser state and accepts an ordinary antiforgery-protected form post.
/// </summary>
public class IndexModel : PageModel
{
    /// <summary>
    /// Gets or sets the editable name submitted by the form.
    /// </summary>
    [BindProperty]
    public string Name { get; set; } = "Blake from Razor";

    /// <summary>
    /// Gets the submitted name for the confirmation shown on this request.
    /// </summary>
    public string? SavedName { get; private set; }

    /// <summary>
    /// Gets the deliberately small DTO exposed to the browser, preserving PascalCase.
    /// </summary>
    public object InitialState => new
    {
        Name,
        IsEnabled = true,
        MinimumLength = 2,
        People = new[]
        {
            new { Id = 1, Name = "Ada Lovelace" },
            new { Id = 2, Name = "Grace Hopper" },
            new { Id = 3, Name = "Alan Turing" }
        }
    };

    /// <summary>
    /// Handles the example form submission without persisting data.
    /// </summary>
    public void OnPostSave() => SavedName = Name;
}
