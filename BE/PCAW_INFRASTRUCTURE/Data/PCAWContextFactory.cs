using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;
using Microsoft.Extensions.Configuration;

namespace PCAW_INFRASTRUCTURE.Data;

public class PCAWContextFactory : IDesignTimeDbContextFactory<PCAWContext>
{
    public PCAWContext CreateDbContext(string[] args)
    {
        var configuration = new ConfigurationBuilder()
            .SetBasePath(Directory.GetCurrentDirectory())
            .AddJsonFile("appsettings.json", optional: true)
            .AddJsonFile("appsettings.Development.json", optional: true)
            .AddEnvironmentVariables()
            .Build();

        var connectionString =
            configuration.GetConnectionString("DefaultConnection")
            ?? throw new InvalidOperationException("Chưa cấu hình connection string.");

        var optionsBuilder = new DbContextOptionsBuilder<PCAWContext>();
        optionsBuilder.UseNpgsql(connectionString);

        return new PCAWContext(optionsBuilder.Options);
    }
}
