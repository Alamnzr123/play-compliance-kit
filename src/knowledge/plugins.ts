import type { Ecosystem } from '../types.js'

/**
 * Plugins that add Android permissions through their own manifest. Used when the project has no
 * android/ folder in the repository (Capacitor, Expo, Flutter before a build), so the merged
 * manifest cannot be read. The list is the typical set; the merged manifest is the source of truth.
 */
export interface PluginPermissions {
    ecosystem: Ecosystem
    names: string[]
    permissions: string[]
}

const LOCATION = ['ACCESS_COARSE_LOCATION', 'ACCESS_FINE_LOCATION']
const BLUETOOTH = ['BLUETOOTH_SCAN', 'BLUETOOTH_CONNECT']

export const PLUGIN_PERMISSIONS: PluginPermissions[] = [
    { ecosystem: 'npm', names: ['@capacitor/geolocation', 'cordova-plugin-geolocation', 'expo-location', 'react-native-geolocation-service', '@react-native-community/geolocation'], permissions: LOCATION },
    { ecosystem: 'pub', names: ['geolocator', 'location'], permissions: LOCATION },
    { ecosystem: 'npm', names: ['@capacitor/camera', 'expo-camera', 'expo-image-picker', 'react-native-vision-camera', 'react-native-image-picker', 'react-native-camera', '@capacitor-mlkit/barcode-scanning', '@capacitor-community/barcode-scanner', 'expo-barcode-scanner'], permissions: ['CAMERA'] },
    { ecosystem: 'pub', names: ['camera', 'image_picker', 'mobile_scanner'], permissions: ['CAMERA'] },
    { ecosystem: 'npm', names: ['@capacitor/push-notifications', '@capacitor/local-notifications', 'expo-notifications', '@react-native-firebase/messaging', 'onesignal-cordova-plugin', 'react-native-onesignal'], permissions: ['POST_NOTIFICATIONS'] },
    { ecosystem: 'pub', names: ['firebase_messaging', 'flutter_local_notifications', 'onesignal_flutter'], permissions: ['POST_NOTIFICATIONS'] },
    { ecosystem: 'npm', names: ['expo-contacts', '@capacitor-community/contacts', 'react-native-contacts'], permissions: ['READ_CONTACTS'] },
    { ecosystem: 'pub', names: ['flutter_contacts', 'contacts_service'], permissions: ['READ_CONTACTS'] },
    { ecosystem: 'npm', names: ['expo-calendar'], permissions: ['READ_CALENDAR', 'WRITE_CALENDAR'] },
    { ecosystem: 'pub', names: ['device_calendar'], permissions: ['READ_CALENDAR', 'WRITE_CALENDAR'] },
    { ecosystem: 'npm', names: ['expo-av', 'expo-audio', 'react-native-audio-recorder-player', '@capacitor-community/speech-recognition'], permissions: ['RECORD_AUDIO'] },
    { ecosystem: 'pub', names: ['record', 'flutter_sound', 'speech_to_text'], permissions: ['RECORD_AUDIO'] },
    { ecosystem: 'npm', names: ['@capacitor-community/bluetooth-le', 'react-native-ble-plx', 'react-native-ble-manager', 'cordova-plugin-bluetooth-serial', 'cordova-plugin-ble-central'], permissions: BLUETOOTH },
    { ecosystem: 'pub', names: ['flutter_blue_plus', 'flutter_reactive_ble', 'print_bluetooth_thermal', 'blue_thermal_printer'], permissions: BLUETOOTH },
    { ecosystem: 'npm', names: ['expo-media-library'], permissions: ['READ_MEDIA_IMAGES', 'READ_MEDIA_VIDEO'] },
    { ecosystem: 'pub', names: ['photo_manager'], permissions: ['READ_MEDIA_IMAGES', 'READ_MEDIA_VIDEO'] },
    { ecosystem: 'npm', names: ['expo-sensors', 'react-native-health-connect'], permissions: ['ACTIVITY_RECOGNITION'] },
    { ecosystem: 'pub', names: ['pedometer', 'health'], permissions: ['ACTIVITY_RECOGNITION'] },
    { ecosystem: 'npm', names: ['react-native-google-mobile-ads', '@capacitor-community/admob'], permissions: ['com.google.android.gms.permission.AD_ID'] },
    { ecosystem: 'pub', names: ['google_mobile_ads'], permissions: ['com.google.android.gms.permission.AD_ID'] },
]
