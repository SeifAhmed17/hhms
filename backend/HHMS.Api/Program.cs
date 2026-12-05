using System.Text;
using System.Text.Json.Serialization;
using HHMS.Api.Data;
using HHMS.Api.Data.Repositories;
using HHMS.Api.Models;
using HHMS.Api.Middleware;
using HHMS.Api.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.ModelBinding.Metadata;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

var builder = WebApplication.CreateBuilder(args);

// ---------- Database ----------
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlServer(builder.Configuration.GetConnectionString("DefaultConnection")));

// ---------- Accounts (ASP.NET Core Identity) ----------
builder.Services.AddIdentityCore<ClsApplicationUser>(options =>
    {
        options.User.RequireUniqueEmail = true;

        // NFR-02: at least 8 characters, with an upper-case letter, a lower-case letter and a digit.
        options.Password.RequiredLength = 8;
        options.Password.RequireUppercase = true;
        options.Password.RequireLowercase = true;
        options.Password.RequireDigit = true;
        options.Password.RequireNonAlphanumeric = false;
    })
    .AddRoles<IdentityRole<Guid>>()
    .AddEntityFrameworkStores<AppDbContext>()
    .AddDefaultTokenProviders(); // lets the admin set a new staff password (ADM-06)

// ---------- Login tokens (JWT) ----------
// The signing key is a secret, so it lives in User Secrets, never in appsettings.json.
var jwtKey = builder.Configuration["Jwt:Key"]
    ?? throw new InvalidOperationException(
        "Jwt:Key is missing. Run: dotnet user-secrets set \"Jwt:Key\" \"<at least 32 random characters>\"");

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        // Keep claim names exactly as we write them in the token ("sub", "role", ...).
        options.MapInboundClaims = false;
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = builder.Configuration["Jwt:Issuer"],
            ValidateAudience = true,
            ValidAudience = builder.Configuration["Jwt:Audience"],
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
            ValidateLifetime = true,
            ClockSkew = TimeSpan.FromMinutes(1),
            RoleClaimType = "role", // so [Authorize(Roles = "...")] reads our "role" claim
            NameClaimType = "sub",
        };
    });
builder.Services.AddAuthorization();

// Creates login tokens; one shared copy is enough because it keeps no data between calls.
builder.Services.AddSingleton<TokenService>();

// ---------- Layers: Controller -> Service -> Repository (Unit of Work) -> AppDbContext ----------
// Scoped = one copy per request, so every repository in a request shares the same AppDbContext.
builder.Services.AddScoped<IUnitOfWork, UnitOfWork>();
builder.Services.AddScoped<AuthService>();
builder.Services.AddScoped<DepartmentService>();
builder.Services.AddScoped<DoctorService>();
builder.Services.AddScoped<AppointmentService>();
builder.Services.ConfigureHttpJsonOptions(options =>
    options.SerializerOptions.Converters.Add(new JsonStringEnumConverter()));

builder.Services.AddScoped<ReceiptService>();
builder.Services.AddScoped<PatientService>();
builder.Services.AddScoped<MedicineService>();
builder.Services.AddScoped<PrescriptionService>();
builder.Services.AddScoped<StaffService>();

builder.Services.AddSingleton<AppointmentNotifier>();
builder.Services.AddHostedService<N8nWebhookSender>();
builder.Services.AddHttpClient(N8nWebhookSender.HttpClientName, client => client.Timeout = TimeSpan.FromSeconds(10));

// ---------- Errors in one standard format (ProblemDetails) ----------
builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<AppExceptionHandler>(); // AppException -> ProblemDetails with its status code

builder.Services.AddControllers(options =>
    {
        // Validation errors use the same camelCase names as the JSON ("nationalId", not "NationalId").
        options.ModelMetadataDetailsProviders.Add(new SystemTextJsonValidationMetadataProvider());
    })
    .AddJsonOptions(options =>
    {
        // Enums travel as text ("Male", "Booked"), as the API specification says.
        options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
    });
// Learn more about configuring OpenAPI at https://aka.ms/aspnet/openapi
builder.Services.AddOpenApi(options => options.AddJwtBearer());

var corsOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [];
builder.Services.AddCors(options => options.AddDefaultPolicy(policy => policy
    .SetIsOriginAllowed(origin => Uri.TryCreate(origin, UriKind.Absolute, out var uri)
        && (uri.IsLoopback || corsOrigins.Contains(origin.TrimEnd('/'), StringComparer.OrdinalIgnoreCase)))
    .AllowAnyHeader()
    .AllowAnyMethod()));

var app = builder.Build();

if (app.Configuration.GetValue<bool>("MigrateDatabaseOnStartup"))
{
    await using var scope = app.Services.CreateAsyncScope();
    await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.MigrateAsync();
}

// Demo data (departments, staff, doctors' hours, medicines, one patient) on a developer's empty database.
if (app.Environment.IsDevelopment() || app.Configuration.GetValue<bool>("SeedDemoData"))
    await DbSeeder.SeedAsync(app.Services);

// Configure the HTTP request pipeline.
app.UseExceptionHandler();
app.UseStatusCodePages();

app.MapOpenApi();
app.UseSwaggerUI(options =>
{
    options.SwaggerEndpoint("/openapi/v1.json", "HHMS API v1");
    options.DocumentTitle = "HHMS API";
    options.EnablePersistAuthorization();
});
app.MapGet("/", () => Results.Redirect("/swagger")).ExcludeFromDescription();

app.UseHttpsRedirection();

app.UseCors();
app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

app.Run();
