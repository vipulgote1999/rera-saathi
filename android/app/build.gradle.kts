plugins {
    id("com.android.application")
}

android {
    namespace = "com.rerasaathi"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.rerasaathi"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "1.0"
    }

    buildTypes {
        debug {
            // Emulator reaches the host machine's dev server as 10.0.2.2.
            buildConfigField("String", "SITE_URL", "\"http://10.0.2.2:8090/\"")
        }
        release {
            isMinifyEnabled = false
            buildConfigField("String", "SITE_URL", "\"https://vipulgote1999.github.io/rera-saathi/\"")
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    buildFeatures {
        buildConfig = true
    }
}

dependencies {
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("com.google.android.material:material:1.12.0")
}
