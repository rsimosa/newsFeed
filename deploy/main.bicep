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
          name: 'RateLimit__PermitPerMinute'
          value: string(rateLimitPerMinute)
        }
      ]
    }
  }
}

@description('Public URL of the app.')
output url string = 'https://${site.properties.defaultHostName}'

@description('Name of the web app. The deploy script uses it for the zip deploy.')
output siteName string = site.name
