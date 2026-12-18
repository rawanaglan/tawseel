using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.Data.SqlClient;
using Tawseel.Data;
using Tawseel.Endpoints;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddSingleton<Db>();

// The website remembers who is signed in with a secure cookie (user id + user type).
builder.Services
    .AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(options =>
    {
        options.Cookie.Name = "tawseel.session";
        options.Cookie.HttpOnly = true;
        options.Cookie.SameSite = SameSiteMode.Strict;
        options.SlidingExpiration = true;
        options.ExpireTimeSpan = TimeSpan.FromHours(8);
        // API calls get a status code instead of a redirect to a login page.
        options.Events.OnRedirectToLogin = ctx => { ctx.Response.StatusCode = 401; return Task.CompletedTask; };
        options.Events.OnRedirectToAccessDenied = ctx => { ctx.Response.StatusCode = 403; return Task.CompletedTask; };
    });
builder.Services.AddAuthorization();

var app = builder.Build();

// Any unexpected error becomes a friendly message. The technical detail goes to the console only.
app.UseExceptionHandler(errorApp => errorApp.Run(async context =>
{
    var error = context.Features.Get<IExceptionHandlerFeature>()?.Error;
    app.Logger.LogError(error, "Request failed: {Path}", context.Request.Path);

    var cannotConnect = error is SqlException sql && sql.Number is -1 or 2 or 53 or 4060 or 18456 or -2146232060;
    context.Response.StatusCode = 500;
    await context.Response.WriteAsJsonAsync(cannotConnect
        ? new { ok = false, code = -100,
                message = "Tawseel can't reach its database.",
                fix = "Make sure the database script and seed data were run, and that appsettings.json points to (localdb)\\MSSQLLocalDB." }
        : new { ok = false, code = -100,
                message = "Something went wrong on our side.",
                fix = "Try again. If it keeps happening, refresh the page." });
}));

app.UseDefaultFiles();
app.UseStaticFiles(new StaticFileOptions
{
    // Always serve the latest version of the pages while developing.
    OnPrepareResponse = ctx => ctx.Context.Response.Headers.CacheControl = "no-cache"
});

app.UseAuthentication();
app.UseAuthorization();

// Quick check that the website can talk to the database: open http://localhost:5087/api/health
app.MapGet("/api/health", async (Db db) =>
{
    var name = await db.ScalarAsync<string>("SELECT DB_NAME()");
    return Reply.Ok(new { database = name });
});

app.MapAuthEndpoints();
app.MapAdminEndpoints();
app.MapPartnerEndpoints();
app.MapRiderEndpoints();
app.MapCustomerEndpoints();

app.Run();
