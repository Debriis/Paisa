# PAISA

PAISA records personal transactions in PostgreSQL. The Android client displays recorded balances and virtual spending allocations. A notification creates an entry for review. Confirmation applies the amount to spendable funds. An opening balance is user supplied and does not verify bank settlement.

## Run on Windows

Run the following from the PAISA project root in PowerShell. PostgreSQL 18 is installed as a Windows service on this machine. Starting a stopped service may require an administrator shell.

~~~powershell
Get-Service postgresql-x64-18
Start-Service postgresql-x64-18
cd backend
npm ci
# For a fresh checkout only: Copy-Item .env.example .env
# Set DATABASE_URL to your PostgreSQL database and JWT_SECRET to a private random secret.
npm run migrate
npm run seed
npm run dev
~~~

Keep the existing backend/.env when restarting this installation. Migrations run once under a database lock. They preserve ledger records. The seed supplies system categories. The API binds to all interfaces on port 4000. To inspect an existing listener before starting another process:

~~~powershell
Get-NetTCPConnection -State Listen -LocalPort 4000 | Select LocalAddress,OwningProcess
Invoke-RestMethod http://localhost:4000/health
~~~

## Android client

Use a second PowerShell window at the project root. The commands below use the installed Android Studio JDK and SDK. The first build may download Android platform tools, NDK and Gradle components.

~~~powershell
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
$env:Path = "$env:ANDROID_HOME\platform-tools;$env:ANDROID_HOME\emulator;$env:JAVA_HOME\bin;$env:Path"
cd mobile
npm ci
adb devices -l
npx expo prebuild --platform android
npx expo run:android --device --no-bundler
npx expo start --dev-client --lan --clear
~~~

To build an APK without selecting a device, run these commands after prebuild.

~~~powershell
cd android
.\gradlew.bat :app:assembleDebug
adb install -r .\app\build\outputs\apk\debug\app-debug.apk
~~~

Open the PAISA development build and choose the Metro server or scan its QR code. Use that build for notification access. The debug APK requires Metro for JavaScript.

## API address and troubleshooting

Set one public environment variable in mobile/.env. The observed Windows Wi-Fi IPv4 address was 10.19.17.162. Check it again after changing networks.

~~~dotenv
EXPO_PUBLIC_API_URL=http://10.19.17.162:4000
~~~

| Client | Address |
| --- | --- |
| Phone on the same Wi-Fi | http://10.19.17.162:4000 while the PC holds that address |
| Android Studio emulator | http://10.0.2.2:4000 |
| Local browser or USB reverse | http://localhost:4000 |

~~~powershell
Get-NetIPAddress -AddressFamily IPv4 -InterfaceAlias Wi-Fi
Invoke-RestMethod http://10.19.17.162:4000/health
~~~

Open the same /health URL in the phone browser, then use Settings → Test connection inside PAISA. After editing mobile/.env, stop the project's Metro server and restart it with the --clear command above. Reload the development client. In Settings, the displayed API origin must match the new value. A firewall or Wi-Fi client isolation can block inbound connections. Use a trusted local network or USB reverse.

For USB, enable Developer options and USB debugging, connect a data cable and accept the phone's authorization prompt. Run the following with the phone selected and the localhost API setting.

~~~powershell
adb devices -l
adb -s YOUR_DEVICE_SERIAL reverse tcp:4000 tcp:4000
adb -s YOUR_DEVICE_SERIAL reverse tcp:8081 tcp:8081
npx expo start --dev-client --localhost --clear
~~~

## Financial and Android workflows

Register, enter your opening balance, allocate reserves and savings, and set a daily target. Use Transactions for manual entries, corrections, refunds and confirmation. Use Jars to move an allocation or add a goal. Settings links to reports, spreadsheet sharing and statement review.

In Android Settings, open Special app access → Notification access (some devices call it Device & app notifications), select PAISA and grant access. Alternatively open PAISA Settings → Open Android notification access. Supported payment notifications are collected by the Kotlin service. Open Transactions → Review detected entries to select the account and import entries for confirmation. Access can be revoked at any time. Manual entry works independently. To test background collection, leave the UI, receive a genuine supported notification, then return to Transactions and inspect the queue. Android force-stop and dismissing the UI have different lifecycle behavior.

## Sarvam

Keep SARVAM_API_KEY in backend/.env. See backend/.env.example for model overrides. The backend handles authentication, financial tool calls, Prism classification, Document AI, Saaras transcription and Bulbul playback data. The review step accepts structured statement rows, and validation rejects ambiguous debit/credit values. Protected endpoints require a bearer token. Use HTTPS for deployed servers.

## Tests

~~~powershell
cd backend
npm test
# Optional live provider checks use the configured account and synthetic inputs
$env:PAISA_LIVE_AI = '1'
npm test
Remove-Item Env:PAISA_LIVE_AI
~~~

The integration tests start an isolated HTTP listener and create test accounts in the configured database. Use a dedicated test database outside this development installation. See DEVELOPMENT_STATUS.md for verification boundaries and TODO.md for open work.
