using Microsoft.Extensions.FileProviders;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddRazorPages();
var app = builder.Build();
var repository = Path.GetFullPath(Path.Combine(app.Environment.ContentRootPath, "..", ".."));

// Serve the same unbundled modules used by the standalone example.
app.UseStaticFiles(new StaticFileOptions
{
    FileProvider = new PhysicalFileProvider(Path.Combine(repository, "src")),
    RequestPath = "/src"
});
app.UseStaticFiles(new StaticFileOptions
{
    FileProvider = new PhysicalFileProvider(Path.Combine(repository, "examples", "fonts")),
    RequestPath = "/examples/fonts"
});
app.MapGet("/examples/{file}", (string file) =>
{
    if (file is not ("app.js" or "controls.js" or "style.css" or "radii.css" or "theme.css"))
        return Results.NotFound();
    var contentType = file.EndsWith(".css", StringComparison.Ordinal) ? "text/css" : "text/javascript";
    return Results.File(Path.Combine(repository, "examples", file), contentType);
});
app.MapRazorPages();
app.Run();
