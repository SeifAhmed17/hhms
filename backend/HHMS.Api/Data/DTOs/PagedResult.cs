using System.ComponentModel.DataAnnotations;

namespace HHMS.Api.DTOs
{
    public record PagedResult<T>(List<T> Items, int Page, int PageSize, int TotalCount);

    public record PageQuery
    {
        [Range(1, int.MaxValue)]
        public int Page { get; init; } = 1;

        [Range(1, 100)]
        public int PageSize { get; init; } = 20;
    }
}
