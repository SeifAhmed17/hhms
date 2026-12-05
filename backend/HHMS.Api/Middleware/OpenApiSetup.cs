using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.OpenApi;
using Microsoft.OpenApi;

namespace HHMS.Api.Middleware
{
    public static class OpenApiSetup
    {
        private const string SchemeName = "Bearer";

        public static OpenApiOptions AddJwtBearer(this OpenApiOptions options)
        {
            options.AddDocumentTransformer((document, _, _) =>
            {
                document.Info.Title = "HHMS API";
                document.Info.Description = "Log in with POST /api/v1/auth/login, copy the token, then press Authorize and paste it.";
                document.Components ??= new OpenApiComponents();
                document.Components.SecuritySchemes ??= new Dictionary<string, IOpenApiSecurityScheme>();
                document.Components.SecuritySchemes[SchemeName] = new OpenApiSecurityScheme
                {
                    Type = SecuritySchemeType.Http,
                    Scheme = "bearer",
                    BearerFormat = "JWT",
                };
                return Task.CompletedTask;
            });

            options.AddOperationTransformer((operation, context, _) =>
            {
                var metadata = context.Description.ActionDescriptor.EndpointMetadata;
                if (!metadata.OfType<IAuthorizeData>().Any() || metadata.OfType<IAllowAnonymous>().Any())
                    return Task.CompletedTask;

                operation.Security ??= new List<OpenApiSecurityRequirement>();
                operation.Security.Add(new OpenApiSecurityRequirement
                {
                    [new OpenApiSecuritySchemeReference(SchemeName, context.Document)] = new List<string>(),
                });
                return Task.CompletedTask;
            });

            return options;
        }
    }
}
