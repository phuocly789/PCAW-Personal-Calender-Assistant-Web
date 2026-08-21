using System.ComponentModel;
using System.Net;
using System.Text.Json;
using System.Text.Json.Serialization;
using Discord;
using Discord.WebSocket;
using GymManagementProject_Api.Middlewares;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using PCAW_INFRASTRUCTURE.Data;

var builder = WebApplication.CreateBuilder(args);

// connect db
var connectionString =
    builder.Configuration["Supabase:ConnectionStrings:DefaultConnection"]
    ?? throw new InvalidOperationException("Connection string 'DefaultConnection' not found.");

builder.Services.AddDbContext<PCAWContext>(options => options.UseNpgsql(connectionString));

//Repositories
builder.Services.AddScoped<IGoogleOauthTokenRepository, GoogleOauthTokenRepository>();
builder.Services.AddScoped<IGoogleAccountRepository, GoogleAccountRepository>();
builder.Services.AddScoped<ICalendarSyncStateRepository, CalendarSyncStateRepository>();
builder.Services.AddScoped<ICalendarEventMetadatumRepository, CalendarEventMetadatumRepository>();
builder.Services.AddScoped<IAiUsageCounterRepository, AiUsageCounterRepository>();
builder.Services.AddScoped<IUserRepository, UserRepository>();
builder.Services.AddScoped<IUserSettingRepository, UserSettingRepository>();
builder.Services.AddScoped<ISheetRowSyncStateRepository, SheetRowSyncStateRepository>();
builder.Services.AddScoped<IGoogleSheetLinkRepository, GoogleSheetLinkRepository>();
builder.Services.AddScoped<IUnitOfWork, UnitOfWork>();

// Cache
builder.Services.AddMemoryCache();

//OpenApi
builder.Services.AddOpenApi();

// Add services to the container.
builder
    .Services.AddControllers()
    .ConfigureApiBehaviorOptions(options =>
    {
        options.InvalidModelStateResponseFactory = context =>
        {
            var errors = context
                .ModelState.Where(x => x.Value?.Errors.Count > 0)
                .SelectMany(x => x.Value!.Errors)
                .Select(x => x.ErrorMessage)
                .ToArray();
            var errorResponse = new ErrorResponse
            {
                StatusCode = StatusCodes.Status400BadRequest,
                Error = "Bad Request",
                Message = string.Join("; ", errors),
            };
            return new BadRequestObjectResult(errorResponse);
        };
    })
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
    });

//Helper

//Swagger
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    options.SwaggerDoc("v1", new OpenApiInfo { Title = "PCAW_API", Version = "v1" });

    //định nghĩa security scheme cho Swagger
    options.AddSecurityDefinition(
        "Bearer",
        new OpenApiSecurityScheme
        {
            In = ParameterLocation.Header,
            Description = "Please enter a valid token",
            Name = "Authorization",
            Type = SecuritySchemeType.Http,
            BearerFormat = "JWT",
            Scheme = "Bearer",
        }
    );

    //thêm yêu cầu bảo mật cho Swagger
    options.AddSecurityRequirement(
        new OpenApiSecurityRequirement
        {
            {
                new OpenApiSecurityScheme
                {
                    Reference = new OpenApiReference
                    {
                        Type = ReferenceType.SecurityScheme,
                        Id = "Bearer",
                    },
                },
                new string[] { }
            },
        }
    );
});

//Forwarded headers (nginx, apache)
builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    options.KnownNetworks.Clear();
    options.KnownProxies.Clear();
});

//Rate limiting
// 5 lần login mỗi phút cho 1 IP, 60 lần request mỗi phút cho 1 IP
builder.Services.AddRateLimiter(o =>
{
    o.AddFixedWindowLimiter(
        "login",
        opt =>
        {
            opt.PermitLimit = 5;
            opt.Window = TimeSpan.FromMinutes(1);
            opt.QueueLimit = 0;
        }
    );
    o.AddFixedWindowLimiter(
        "global",
        opt =>
        {
            opt.PermitLimit = 60;
            opt.Window = TimeSpan.FromMinutes(1);
            opt.QueueLimit = 0;
        }
    );
    o.RejectionStatusCode = 429;
});

//CORS
var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [];
builder.Services.AddCors(options =>
{
    options.AddPolicy(
        "AllowAllOrigins",
        builder =>
            builder.WithOrigins(allowedOrigins).AllowAnyHeader().AllowAnyMethod().AllowCredentials()
    );
});

//Authentication
builder
    .Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        var supabaseUrl =
            builder.Configuration.GetSection("Supabase:Url").Value
            ?? throw new InvalidOperationException("Supabase URL Không Được Tìm Thấy.");
        options.Authority = $"{supabaseUrl}/auth/v1";

        options.MapInboundClaims = false;

        options.TokenValidationParameters = new TokenValidationParameters()
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,

            ValidIssuer = $"{supabaseUrl}/auth/v1",
            ValidAudience = "authenticated",
        };
        options.Events = new JwtBearerEvents
        {
            OnAuthenticationFailed = context =>
            {
                Console.WriteLine("========== JWT AUTH FAILED ==========");
                Console.WriteLine(context.Exception.Message);
                Console.WriteLine(context.Exception);
                Console.WriteLine("=====================================");

                return Task.CompletedTask;
            },

            OnTokenValidated = context =>
            {
                Console.WriteLine("========== JWT AUTH SUCCESS ==========");

                Console.WriteLine($"User ID: {context.Principal?.FindFirst("sub")?.Value}");

                Console.WriteLine($"Email: {context.Principal?.FindFirst("email")?.Value}");

                Console.WriteLine($"Role: {context.Principal?.FindFirst("role")?.Value}");

                Console.WriteLine("======================================");

                return Task.CompletedTask;
            },

            OnForbidden = async context =>
            {
                context.Response.StatusCode = StatusCodes.Status403Forbidden;
                context.Response.ContentType = "application/json";
                var reponse = new ErrorResponse
                {
                    StatusCode = StatusCodes.Status403Forbidden,
                    Message = "Bạn không có quyền truy cập tính năng này",
                    Error = "Forbidden",
                };
                await context.Response.WriteAsync(JsonSerializer.Serialize(reponse));
            },
        };
    });

//DI Discord
builder.Services.Configure<DiscordOptions>(builder.Configuration.GetSection("Discord"));
builder.Services.AddSingleton<DiscordSocketClient>(sp =>
{
    var config = new DiscordSocketConfig
    {
        GatewayIntents =
            GatewayIntents.Guilds
            | GatewayIntents.GuildMembers
            | GatewayIntents.DirectMessages
            | GatewayIntents.MessageContent,
    };

    return new DiscordSocketClient(config);
});
builder.Services.AddHostedService<DiscordBotWorker>();
builder.Services.AddSingleton<GuildMembershipService>();

// DI Services
builder.Services.AddScoped<IAuthService, AuthService>();
builder.Services.AddScoped<IGoogleTokenService, GoogleTokenService>();
builder.Services.AddSingleton<IEncryptionService, EncryptionService>();
builder.Services.AddScoped<IGoogleCalendarService, GoogleCalendarService>();
builder.Services.AddScoped<ICalendarStatsService, CalendarStatsService>();
builder.Services.AddScoped<ICalendarAppService, CalendarAppService>();
builder.Services.AddScoped<ICategoryAppService, CategoryAppService>();
builder.Services.AddScoped<IGoogleSheetService, GoogleSheetService>();
builder.Services.AddScoped<IIntentParsingService, GeminiIntentService>();

//Context
builder.Services.AddHttpContextAccessor();

//JwtService
builder.Services.AddAuthorization();

var app = builder.Build();

app.UseForwardedHeaders();

//UseCors
app.UseCors("AllowAllOrigins");

//Rate Limiting
app.UseRateLimiter();

//Static files
app.UseStaticFiles();

//Middleware
app.UseMiddleware<GlobalExceptionMiddleware>();

//Authentication & Authorization
app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

app.UseSwagger();
app.UseSwaggerUI();

app.Run();
