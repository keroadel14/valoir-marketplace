# syntax=docker/dockerfile:1

# ---------- Build stage ----------
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src

# Restore first (cached layer as long as the project files don't change)
COPY ["src/Valoir.WebApi/Valoir.WebApi.csproj", "src/Valoir.WebApi/"]
COPY ["src/Valoir.Application/Valoir.Application.csproj", "src/Valoir.Application/"]
COPY ["src/Valoir.Domain/Valoir.Domain.csproj", "src/Valoir.Domain/"]
COPY ["src/Valoir.Infrastructure/Valoir.Infrastructure.csproj", "src/Valoir.Infrastructure/"]
RUN dotnet restore "src/Valoir.WebApi/Valoir.WebApi.csproj"

# Only the backend source goes into the image (frontend, tests and docs stay out)
COPY src/ src/
RUN dotnet publish "src/Valoir.WebApi/Valoir.WebApi.csproj" -c Release -o /app/publish /p:UseAppHost=false

# ---------- Runtime stage ----------
FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS final

# curl is only used by the container HEALTHCHECK
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY --from=build --chown=app:app /app/publish .

ENV ASPNETCORE_URLS=http://+:8080 \
    ASPNETCORE_ENVIRONMENT=Production

# Run as the non-root "app" user that ships with the official .NET 8 images
USER $APP_UID

EXPOSE 8080

# Liveness only; readiness (database + Redis) is /health/ready
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
    CMD curl -fsS http://localhost:8080/health || exit 1

# Web API by default. Migration job: `docker run <image> --migrate`
ENTRYPOINT ["dotnet", "Valoir.WebApi.dll"]
