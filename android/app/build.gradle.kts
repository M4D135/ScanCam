import java.util.Properties

import groovy.json.JsonSlurper
import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// One version for the web reader and the app: package.json is the source.
val webVersion: String = run {
    @Suppress("UNCHECKED_CAST")
    val pkg = JsonSlurper().parse(rootProject.file("../package.json")) as Map<String, Any?>
    pkg["version"] as? String ?: error("package.json ne contient pas de version.")
}
val webVersionCode: Int = run {
    val parts = Regex("""^(\d+)\.(\d+)\.(\d+)$""").matchEntire(webVersion)?.destructured?.toList()?.map(String::toInt)
        ?: error("Version de package.json non conforme (x.y.z attendu) : $webVersion")
    require(parts[1] < 100 && parts[2] < 100) { "Mineure et correctif doivent rester sous 100 : $webVersion" }
    parts[0] * 10_000 + parts[1] * 100 + parts[2]
}

/** Copies the self-contained reader (npm run build) into the app assets. */
abstract class CopyWebAppTask : DefaultTask() {
    @get:InputFile
    @get:PathSensitive(PathSensitivity.NONE)
    abstract val html: RegularFileProperty

    @get:OutputDirectory
    abstract val outputDir: DirectoryProperty

    @TaskAction
    fun copy() {
        val source = html.get().asFile
        check(source.length() > 0) { "dist/ScanCam.html est vide : lance npm run build." }
        val target = outputDir.get().asFile
        target.deleteRecursively()
        target.mkdirs()
        source.copyTo(target.resolve("index.html"), overwrite = true)
    }
}

android {
    namespace = "fr.estrasse.scancam"
    compileSdk = 36

    defaultConfig {
        applicationId = "fr.estrasse.scancam"
        minSdk = 26
        targetSdk = 36
        versionCode = webVersionCode
        versionName = webVersion
    }

    signingConfigs {
        // Public Android debug key, committed so test builds update each other.
        getByName("debug") {
            storeFile = rootProject.file("signing/debug.keystore")
            storePassword = "android"
            keyAlias = "androiddebugkey"
            keyPassword = "android"
            storeType = "pkcs12"
        }
        // ScanCam's own key, kept in this private repository with its password
        // (signing/release.properties), never in the DEV pack: whoever can read
        // the repository can sign an update (see docs/ANDROID.md).
        create("release") {
            val properties = rootProject.file("signing/release.properties")
            if (properties.isFile) {
                val values = Properties().apply { properties.inputStream().use { load(it) } }
                storeFile = rootProject.file("signing/" + values.getProperty("storeFile", "release.p12"))
                storePassword = values.getProperty("storePassword")
                keyAlias = values.getProperty("keyAlias", "scancam")
                keyPassword = values.getProperty("keyPassword") ?: values.getProperty("storePassword")
                storeType = "pkcs12"
            }
        }
    }

    buildTypes {
        // Development builds (fr.estrasse.scancam.debug, public repository key),
        // installable next to ScanCam under another name.
        getByName("debug") {
            applicationIdSuffix = ".debug"
            signingConfig = signingConfigs.getByName("debug")
            resValue("string", "app_name", "ScanCam debug")
        }
        // ScanCam itself (fr.estrasse.scancam): not debuggable, R8, private key.
        getByName("release") {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            // Unsigned if signing/release.properties is missing (CI then fails).
            signingConfig = signingConfigs.getByName("release").takeIf { it.storeFile != null }
            resValue("string", "app_name", "ScanCam")
        }
    }

    buildFeatures {
        buildConfig = true
        resValues = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    testOptions {
        unitTests.isReturnDefaultValues = true
    }

    lint {
        abortOnError = true
        warningsAsErrors = false
        checkReleaseBuilds = false
        // Full list in app/build/reports/lint-results-debug.txt (printed by CI on failure).
        textReport = true
        // Version reminders are not defects; upgrades are deliberate.
        disable += setOf("GradleDependency", "NewerVersionAvailable", "AndroidGradlePluginVersion", "OldTargetApi")
    }

    // No Google-encrypted dependency report inside the APK.
    dependenciesInfo {
        includeInApk = false
        includeInBundle = false
    }
}

kotlin {
    compilerOptions {
        jvmTarget.set(JvmTarget.JVM_17)
    }
}

androidComponents {
    onVariants { variant ->
        // One task per variant: AGP gives each generated directory its own location.
        val copyWebApp = tasks.register<CopyWebAppTask>("copyWebApp${variant.name.replaceFirstChar(Char::titlecase)}") {
            html.set(rootProject.file("../dist/ScanCam.html"))
        }
        variant.sources.assets?.addGeneratedSourceDirectory(copyWebApp, CopyWebAppTask::outputDir)
    }
}

dependencies {
    implementation("androidx.activity:activity-ktx:1.10.1")
    implementation("androidx.core:core-ktx:1.16.0")
    implementation("androidx.webkit:webkit:1.14.0")
    testImplementation("junit:junit:4.13.2")
}
