FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY ["Resturant Backend/Sorrel.Api/Sorrel.Api.csproj", "Resturant Backend/Sorrel.Api/"]
RUN dotnet restore "Resturant Backend/Sorrel.Api/Sorrel.Api.csproj"
COPY . .
RUN dotnet publish "Resturant Backend/Sorrel.Api/Sorrel.Api.csproj" \
    --configuration Release \
    --no-restore \
    --output /app/publish \
    /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
ENV ASPNETCORE_HTTP_PORTS=8080
RUN apt-get update \
    && apt-get install --yes --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*
COPY --from=build /app/publish .
USER $APP_UID
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
    CMD curl --fail --silent http://localhost:8080/health/ready || exit 1
ENTRYPOINT ["dotnet", "Sorrel.Api.dll"]
