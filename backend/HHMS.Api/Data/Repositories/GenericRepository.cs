using Microsoft.EntityFrameworkCore;

namespace HHMS.Api.Data.Repositories
{
    /// <summary>
    /// The basic operations every table needs. Specific repositories inherit these and add their own queries.
    /// Repositories never save: the Unit of Work saves everything at once (see UnitOfWork.cs).
    /// </summary>
    public interface IGenericRepository<T> where T : class
    {
        Task<T?> GetByIdAsync(Guid id);
        Task<List<T>> GetAllAsync();
        Task AddAsync(T entity);
        void Update(T entity);
        void Remove(T entity);
    }

    public class GenericRepository<T> : IGenericRepository<T> where T : class
    {
        protected readonly AppDbContext _db;
        protected readonly DbSet<T> _set; // the table, for example _db.Patients

        public GenericRepository(AppDbContext db)
        {
            _db = db;
            _set = db.Set<T>();
        }

        public async Task<T?> GetByIdAsync(Guid id) => await _set.FindAsync(id);

        public Task<List<T>> GetAllAsync() => _set.ToListAsync();

        public async Task AddAsync(T entity) => await _set.AddAsync(entity);

        public void Update(T entity) => _set.Update(entity);

        public void Remove(T entity) => _set.Remove(entity);
    }
}
