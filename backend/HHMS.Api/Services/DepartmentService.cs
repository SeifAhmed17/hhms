using HHMS.Api.Data.Repositories;
using HHMS.Api.DTOs;
using HHMS.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace HHMS.Api.Services
{
    public class DepartmentService
    {
        private readonly IUnitOfWork _uow;

        public DepartmentService(IUnitOfWork uow)
        {
            _uow = uow;
        }

        public Task<List<DepartmentDto>> ListAsync() => _uow.Departments.ListAsync();

        public async Task<DepartmentDto> CreateAsync(SaveDepartmentRequest req)
        {
            var name = await CheckNameAsync(req.Name, null);

            var department = new ClsDepartment { Name = name, ConsultationFee = req.ConsultationFee!.Value };
            await _uow.Departments.AddAsync(department);
            await SaveAsync(name);

            return ToDto(department);
        }

        public async Task<DepartmentDto> UpdateAsync(Guid id, SaveDepartmentRequest req)
        {
            var department = await _uow.Departments.GetByIdAsync(id)
                ?? throw AppException.NotFound("Department not found");

            var name = await CheckNameAsync(req.Name, id);
            department.Name = name;
            department.ConsultationFee = req.ConsultationFee!.Value;
            await SaveAsync(name);

            return ToDto(department);
        }

        public async Task DeleteAsync(Guid id)
        {
            var department = await _uow.Departments.GetByIdAsync(id)
                ?? throw AppException.NotFound("Department not found");

            if (await _uow.Departments.HasDoctorsAsync(id))
                throw AppException.Conflict("Department has doctors", "Move or remove its doctors before deleting this department.");

            _uow.Departments.Remove(department);
            await _uow.SaveChangesAsync();
        }

        private async Task<string> CheckNameAsync(string rawName, Guid? exceptId)
        {
            var name = rawName.Trim();
            if (name.Length == 0)
                throw AppException.Invalid("name", new[] { "Enter the department name." });
            if (await _uow.Departments.NameTakenAsync(name, exceptId))
                throw NameTaken(name);
            return name;
        }

        private async Task SaveAsync(string name)
        {
            try
            {
                await _uow.SaveChangesAsync();
            }
            catch (DbUpdateException ex) when (ex.IsUniqueViolation())
            {
                throw NameTaken(name);
            }
        }

        private static AppException NameTaken(string name) =>
            AppException.Conflict("Department exists", $"A department named \"{name}\" already exists.");

        private static DepartmentDto ToDto(ClsDepartment department) =>
            new(department.Id, department.Name, department.ConsultationFee);
    }
}
