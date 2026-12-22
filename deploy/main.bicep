@description('Prefix for resource names. The web app name adds a unique suffix.')
@minLength(3)
@maxLength(20)
param namePrefix string = 'newsfeed'

@description('Azure region for all resources.')
param location string = resourceGroup().location

@description('App Service plan SKU. F1 is the free tier.')
@allowed(['F1', 'B1'])
param skuName string = 'F1'

@description('Linux runtime stack of the web app.')
param linuxFxVersion string = 'DOTNETCORE|10.0'

@description('Per-address request limit per minute. Load and smoke tests override this.')
param rateLimitPerMinute int = 60

@description('Public site key of the Cloudflare Turnstile widget. With the secret key empty, the human check stays off.')
param turnstileSiteKey string = ''

@secure()
@description('Secret key of Cloudflare Turnstile. The deploy takes it from the environment and never from a file in the repository.')
param turnstileSecretKey string = ''

@secure()
@description('Secret that signs the session cookie, at least 32 characters when the human check is on. A new value ends all sessions. The deploy takes it from the environment and never from a file in the repository.')
param sessionSigningKey string = ''

@description('Azure region for the log workspace and Application Insights. The region of the web app does not offer them.')
param monitorLocation string = 'westus2'

@description('Daily cap of the log data in GB. It keeps the log inside the free allowance.')
param logDailyCapGb string = '0.1'

var humanCheckOn = !empty(turnstileSiteKey) && !empty(turnstileSecretKey)
var suffix = uniqueString(resourceGroup().id)
var planName = '${namePrefix}-plan'
var siteName = '${namePrefix}-${suffix}'

resource plan 'Microsoft.Web/serverfarms@2023-12-01' = {
  name: planName
  location: location
  kind: 'linux'
  sku: {
    name: skuName
  }
  properties: {
    reserved: true
  }
}

resource logs 'Microsoft.OperationalInsights/workspaces@2023-09-01' = {
  name: '${namePrefix}-logs'
  location: monitorLocation
  properties: {
    sku: {
      name: 'PerGB2018'
    }
    retentionInDays: 30
    workspaceCapping: {
      dailyQuotaGb: json(logDailyCapGb)
    }
  }
}

resource insights 'Microsoft.Insights/components@2020-02-02' = {
  name: '${namePrefix}-insights'
  location: monitorLocation
  kind: 'web'
  properties: {
    Application_Type: 'web'
    WorkspaceResourceId: logs.id
  }
}

resource site 'Microsoft.Web/sites@2023-12-01' = {
  name: siteName
  location: location
  kind: 'app,linux'
  properties: {
    serverFarmId: plan.id
    httpsOnly: true
    siteConfig: {
      linuxFxVersion: linuxFxVersion
      minTlsVersion: '1.2'
      ftpsState: 'Disabled'
      http20Enabled: true
      alwaysOn: false
      healthCheckPath: '/health'
      appSettings: [
        {
          name: 'APPLICATIONINSIGHTS_CONNECTION_STRING'
          value: insights.properties.ConnectionString
        }
        {
          name: 'RateLimit__PermitPerMinute'
          value: string(rateLimitPerMinute)
        }
        {
          name: 'Session__Required'
          value: toLower(string(humanCheckOn))
        }
        {
          name: 'Session__SigningKey'
          value: sessionSigningKey
        }
        {
          name: 'HumanVerification__SiteKey'
          value: turnstileSiteKey
        }
        {
          name: 'HumanVerification__SecretKey'
          value: turnstileSecretKey
        }
      ]
    }
  }
}

@description('Public URL of the app.')
output url string = 'https://${site.properties.defaultHostName}'

@description('Name of the web app. The deploy script uses it for the zip deploy.')
output siteName string = site.name
