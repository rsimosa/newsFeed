using 'main.bicep'

param namePrefix = 'newsfeed'
param skuName = 'F1'
param rateLimitPerMinute = 60
param turnstileSiteKey = readEnvironmentVariable('TURNSTILE_SITE_KEY', '')
param turnstileSecretKey = readEnvironmentVariable('TURNSTILE_SECRET_KEY', '')
param sessionSigningKey = readEnvironmentVariable('SESSION_SIGNING_KEY', '')
