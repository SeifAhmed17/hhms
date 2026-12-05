using Microsoft.AspNetCore.Mvc.ModelBinding;

namespace HHMS.Api.Middleware
{
    // Enums in the URL (?status=Booked) by name only, like in JSON bodies. A number gets 400.
    public class EnumNameBinderProvider : IModelBinderProvider
    {
        public IModelBinder? GetBinder(ModelBinderProviderContext context)
        {
            var type = Nullable.GetUnderlyingType(context.Metadata.ModelType) ?? context.Metadata.ModelType;
            return type.IsEnum ? new EnumNameBinder(type) : null;
        }
    }

    public class EnumNameBinder : IModelBinder
    {
        private readonly Type _enumType;

        public EnumNameBinder(Type enumType)
        {
            _enumType = enumType;
        }

        public Task BindModelAsync(ModelBindingContext context)
        {
            var values = context.ValueProvider.GetValue(context.ModelName);
            var value = values.FirstValue?.Trim();
            if (string.IsNullOrEmpty(value))
                return Task.CompletedTask; // not sent: no filter

            context.ModelState.SetModelValue(context.ModelName, values);
            var name = Enum.GetNames(_enumType).FirstOrDefault(n => n.Equals(value, StringComparison.OrdinalIgnoreCase));
            if (name is null)
                context.ModelState.TryAddModelError(context.ModelName, new FormatException(), context.ModelMetadata);
            else
                context.Result = ModelBindingResult.Success(Enum.Parse(_enumType, name));

            return Task.CompletedTask;
        }
    }
}
