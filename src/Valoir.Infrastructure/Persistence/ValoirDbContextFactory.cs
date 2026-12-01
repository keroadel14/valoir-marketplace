using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace Valoir.Infrastructure.Persistence;

/// <summary>
/// Design-time factory for EF Core tooling (dotnet ef migrations add / database update).
/// Reads the same variables as the API so local tooling and the running app agree.
/// </summary>
public class ValoirDbContextFactory : IDesignTimeDbContextFactory<ValoirDbContext>
{
    private const string LocalDevConnection = "Host=localhost;Port=5432;Database=valoir;Username=valoir;Password=valoir";

    public ValoirDbContext CreateDbContext(string[] args)
    {
        var cs = new[]
            {
                Environment.GetEnvironmentVariable("ConnectionStrings__DefaultConnection"),
                Environment.GetEnvironmentVariable("VALOIR_DB_CONNECTION"),
                Environment.GetEnvironmentVariable("VALOIR_CONNECTION") // legacy name, kept for old scripts
            }
            .FirstOrDefault(v => !string.IsNullOrWhiteSpace(v))
            ?? LocalDevConnection;

        var optionsBuilder = new DbContextOptionsBuilder<ValoirDbContext>();
        optionsBuilder.UseNpgsql(cs);
        return new ValoirDbContext(optionsBuilder.Options);
    }
}
