using System.Text.Json;
using InsureEdge.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Metadata;

// Dev tool, no database connection is opened.
//   ModelDump json <out.json>        dumps entities/tables/columns of the model (as built for SQL Server)
//   ModelDump mssql-script <out.sql> builds the SQL Server model and writes EF's full CREATE script
//   ModelDump seed-admin             creates a local client + admin user through the app's DbContext
//                                    (connects; reads APP_DB_CONNECTION, SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD,
//                                    optional SEED_CLIENT_ID to use an existing client)
var mode = args.ElementAtOrDefault(0) ?? "json";

if (mode == "seed-admin")
{
    var conn = Environment.GetEnvironmentVariable("APP_DB_CONNECTION") ?? throw new InvalidOperationException("Set APP_DB_CONNECTION.");
    var email = Environment.GetEnvironmentVariable("SEED_ADMIN_EMAIL") ?? "admin@insureedge.local";
    var password = Environment.GetEnvironmentVariable("SEED_ADMIN_PASSWORD") ?? throw new InvalidOperationException("Set SEED_ADMIN_PASSWORD.");
    var seedOpts = new DbContextOptionsBuilder<InsureEdgeDbContext>()
        .UseSqlServer(conn).AddInterceptors(new LegacyRequiredDefaultsInterceptor()).Options;
    using var seedDb = new InsureEdgeDbContext(seedOpts);

    // SEED_CLIENT_ID puts the admin on an existing client (e.g. one copied from the server by copy-server-data.ps1).
    const string clientName = "Local Dev Client";
    var seedClientId = long.TryParse(Environment.GetEnvironmentVariable("SEED_CLIENT_ID"), out var sc) ? sc : (long?)null;
    var client = seedClientId != null
        ? seedDb.Clients.FirstOrDefault(c => c.Id == seedClientId) ?? throw new InvalidOperationException($"Client {seedClientId} not found.")
        : seedDb.Clients.FirstOrDefault(c => c.CompanyName == clientName);
    if (client == null)
    {
        client = new InsureEdge.Domain.Entities.Client { CompanyName = clientName, IsActive = true, Status = "Active", CreatedOn = DateTime.UtcNow };
        seedDb.Clients.Add(client);
        seedDb.SaveChanges();
        Console.WriteLine($"Created client '{clientName}' (Id {client.Id}).");
    }

    var user = seedDb.Users.FirstOrDefault(u => u.Email == email);
    if (user == null)
    {
        user = new InsureEdge.Domain.Entities.User
        {
            FirstName = "Local", LastName = "Admin", Email = email, IsActive = true, ClientId = client.Id,
            CreatedOn = DateTime.UtcNow, PasswordHash = BCrypt.Net.BCrypt.HashPassword(password)
        };
        seedDb.Users.Add(user);
        seedDb.SaveChanges();
        Console.WriteLine($"Created admin user {email} (Id {user.Id}) for client {client.Id}.");
    }
    else Console.WriteLine($"Admin user {email} already exists (Id {user.Id}).");
    return;
}
var outPath = args.ElementAtOrDefault(1) ?? (mode == "json" ? "ef-model.json" : "ef-create.sql");

// "json" reads the original (PostgreSQL, snake_case) model without the generated SQL Server mapping:
// it is the input map-model.ps1 uses to regenerate LegacyModelMapping.g.cs.
if (mode == "json") AppContext.SetSwitch(InsureEdgeDbContext.SkipLegacyMappingSwitch, true);
var opts = mode == "json"
    ? new DbContextOptionsBuilder<InsureEdgeDbContext>().UseNpgsql("Host=unused").UseSnakeCaseNamingConvention().Options
    : new DbContextOptionsBuilder<InsureEdgeDbContext>()
        .UseSqlServer("Server=unused;Database=unused;Trusted_Connection=True;TrustServerCertificate=True").Options;
using var db = new InsureEdgeDbContext(opts);

if (mode == "split-navs")
{
    // Navigations whose target entity is split across a legacy table and its companion table. EF Core 8 cannot
    // translate an entity comparison such as `x.Nav == null` for these ("Sequence contains more than one element").
    var splitModel = db.GetService<IDesignTimeModel>().Model;
    var lines = splitModel.GetEntityTypes()
        .SelectMany(e => e.GetNavigations().Select(n => (e, n)))
        .Where(t => !t.n.IsCollection && t.n.TargetEntityType.GetTableMappings().Select(m => m.Table.Name).Distinct().Count() > 1)
        .Select(t => $"{t.e.ClrType.Name}.{t.n.Name} -> {t.n.TargetEntityType.ClrType.Name}")
        .OrderBy(s => s).ToList();
    File.WriteAllLines(outPath, lines);
    Console.WriteLine($"{lines.Count} reference navigations to split entities written to {outPath}");
    return;
}

if (mode == "fks")
{
    // Every relationship: dependent table.column(s) -> principal table, as mapped for SQL Server.
    // Used to find legacy foreign keys whose parent the app writes to a different table.
    var fkModel = db.GetService<IDesignTimeModel>().Model;
    var fkLines = fkModel.GetEntityTypes()
        .SelectMany(e => e.GetForeignKeys())
        .Select(fk =>
        {
            var depProp = fk.Properties.First();
            var depMap = depProp.GetTableColumnMappings().First();
            var prinTable = fk.PrincipalKey.Properties.First().GetTableColumnMappings().First().TableMapping.Table.Name;
            return $"{fk.DeclaringEntityType.ClrType.Name}|{depMap.TableMapping.Table.Name}|{depMap.Column.Name}|{fk.PrincipalEntityType.ClrType.Name}|{prinTable}";
        })
        .Distinct().OrderBy(s => s).ToList();
    File.WriteAllLines(outPath, fkLines);
    Console.WriteLine($"{fkLines.Count} relationships written to {outPath}");
    return;
}

if (mode == "mssql-script")
{
    var script = db.Database.GenerateCreateScript();
    File.WriteAllText(outPath, script);
    Console.WriteLine($"SQL Server create script: {script.Length:N0} chars written to {outPath}");
    return;
}

var model = db.GetService<IDesignTimeModel>().Model;
var entities = model.GetEntityTypes()
    .Where(e => !e.IsOwned())
    .OrderBy(e => e.GetTableName())
    .Select(e =>
    {
        var mappings = e.GetTableMappings().Select(m => m.Table.Name).Distinct().ToArray();
        return new
        {
            Entity = e.ClrType.Name,
            Table = e.GetTableName(),
            Tables = mappings,
            Key = e.FindPrimaryKey()?.Properties.Select(p => p.Name).ToArray() ?? Array.Empty<string>(),
            Properties = e.GetProperties().Select(p =>
            {
                var tm = p.GetTableColumnMappings().First();
                return new
                {
                    p.Name,
                    Table = tm.TableMapping.Table.Name,
                    Column = tm.Column.Name,
                    ClrType = (Nullable.GetUnderlyingType(p.ClrType) ?? p.ClrType).Name,
                    Nullable = p.IsNullable,
                    StoreType = tm.Column.StoreType,
                    Converter = p.GetValueConverter()?.GetType().Name,
                    IsShadow = p.IsShadowProperty()
                };
            }).ToArray()
        };
    }).ToArray();

File.WriteAllText(outPath, JsonSerializer.Serialize(entities, new JsonSerializerOptions { WriteIndented = true }));
Console.WriteLine($"Entities: {entities.Length}; written to {outPath}");
