import java.util.Properties

plugins {
    id("com.android.application")
    id("kotlin-android")
    // The Flutter Gradle Plugin must be applied after the Android and Kotlin Gradle plugins.
    id("dev.flutter.flutter-gradle-plugin")
    id("com.google.gms.google-services")
}

val releaseProperties = Properties().apply {
    val source = rootProject.file("key.properties")
    if (source.exists()) source.inputStream().use { load(it) }
}
fun releaseValue(name: String, environment: String): String? =
    System.getenv(environment)?.takeIf { it.isNotBlank() }
        ?: releaseProperties.getProperty(name)?.takeIf { it.isNotBlank() }
val signingStore = releaseValue("storeFile", "ANDROID_KEYSTORE_PATH")
val signingPassword = releaseValue("storePassword", "ANDROID_KEYSTORE_PASSWORD")
val signingAlias = releaseValue("keyAlias", "ANDROID_KEY_ALIAS")
val signingKeyPassword = releaseValue("keyPassword", "ANDROID_KEY_PASSWORD")
val signingReady = listOf(signingStore, signingPassword, signingAlias, signingKeyPassword).all { !it.isNullOrBlank() }
val mapsKey = System.getenv("GOOGLE_MAPS_ANDROID_API_KEY")?.trim()
    ?: providers.gradleProperty("GOOGLE_MAPS_ANDROID_API_KEY").orNull?.trim()
    ?: releaseProperties.getProperty("mapsApiKey")?.trim()
    ?: ""

val verifyReleaseConfiguration by tasks.registering {
    doLast {
        check(signingReady) { "Production signing required. Configure android/key.properties or ANDROID_KEYSTORE_* environment variables." }
        check(rootProject.file(signingStore!!).isFile) { "Configured production keystore does not exist." }
        check(mapsKey.isNotBlank()) { "Configure a restricted GOOGLE_MAPS_ANDROID_API_KEY for release." }
    }
}
tasks.configureEach {
    if (name == "preReleaseBuild") dependsOn(verifyReleaseConfiguration)
}

android {
    namespace = "com.rydo.captain"
    compileSdk = flutter.compileSdkVersion
    ndkVersion = "28.2.13676358"

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_11
        targetCompatibility = JavaVersion.VERSION_11
    }


    defaultConfig {
        manifestPlaceholders["googleMapsApiKey"] = mapsKey
        // TODO: Specify your own unique Application ID (https://developer.android.com/studio/build/application-id.html).
        applicationId = "app.pickus.pickus"
        // You can update the following values to match your application needs.
        // For more information, see: https://flutter.dev/to/review-gradle-config.
        minSdk = flutter.minSdkVersion
        targetSdk = flutter.targetSdkVersion
        versionCode = flutter.versionCode
        versionName = flutter.versionName
    }

    signingConfigs {
        if (signingReady) create("production") {
            storeFile = rootProject.file(signingStore!!)
            storePassword = signingPassword
            keyAlias = signingAlias
            keyPassword = signingKeyPassword
        }
    }
    buildTypes {
        release {
            signingConfig = if (signingReady) signingConfigs.getByName("production") else null
        }
    }
}

kotlin {
    compilerOptions {
        jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_11)
    }
}

flutter {
    source = "../.."
}
