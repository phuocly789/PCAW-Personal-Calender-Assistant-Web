# Build context is the BE/ folder (see docker-build-push-action `context: ./BE` in the workflow),
# so paths below are relative to BE/, not to this Dockerfile's own directory.

FROM mcr.microsoft.com/dotnet/sdk:9.0 AS build
WORKDIR /src

# Restore first, using only the .csproj files, so this layer is cached
# unless a dependency actually changes (source edits won't bust it).
COPY PCAW_API/PCAW_API.csproj PCAW_API/
COPY PCAW_INFRASTRUCTURE/PCAW_INFRASTRUCTURE.csproj PCAW_INFRASTRUCTURE/
RUN dotnet restore PCAW_API/PCAW_API.csproj

COPY PCAW_API/ PCAW_API/
COPY PCAW_INFRASTRUCTURE/ PCAW_INFRASTRUCTURE/
RUN dotnet publish PCAW_API/PCAW_API.csproj -c Release -o /app/publish --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:9.0 AS runtime
WORKDIR /app

ENV ASPNETCORE_URLS=http://+:8080 \
    ASPNETCORE_ENVIRONMENT=Production \
    DOTNET_EnableDiagnostics=0
EXPOSE 8080

COPY --from=build /app/publish .

# Run as the non-root user baked into the official .NET runtime image.
USER $APP_UID

ENTRYPOINT ["dotnet", "PCAW_API.dll"]
