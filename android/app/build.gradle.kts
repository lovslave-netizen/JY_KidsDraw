import java.util.Properties

plugins { id("com.android.application") }

// 버전은 저장소의 package.json 한 곳에서만 올린다. tools/build_apk.ps1 이 넘겨 준다.
val appVersion = providers.gradleProperty("appVersion").get()
val (major, minor, patch) = appVersion.split(".").map { it.toInt() }
val signing = Properties().apply { file(providers.gradleProperty("signingFile").get()).inputStream().use { load(it) } }

android {
    namespace = "com.jy.kidsdraw"
    compileSdk = 36
    defaultConfig {
        applicationId = "com.jy.kidsdraw"
        minSdk = 26
        targetSdk = 35
        versionCode = major * 10000 + minor * 100 + patch
        versionName = appVersion
    }
    signingConfigs {
        create("release") {
            storeFile = file(signing.getProperty("storeFile"))
            storePassword = signing.getProperty("storePassword")
            keyAlias = signing.getProperty("keyAlias")
            keyPassword = signing.getProperty("keyPassword")
        }
    }
    buildTypes { release { signingConfig = signingConfigs.getByName("release") } }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}
