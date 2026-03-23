---
title: "Flutter Push Notifications with FCM: Complete Implementation Guide"
date: 2026-03-23
last_updated: 2026-03-23
tags: [flutter, firebase, fcm, push-notifications, mobile, ios, android, permissions, lifecycle]
source: "claude code session — detailed Q&A on FCM setup, permission lifecycle, and token management"
---

## Key Points

- FCM in Flutter requires `firebase_messaging` + `firebase_core`; foreground display needs `flutter_local_notifications` separately
- Background message handler **must** be a top-level function (runs in its own isolate)
- iOS gives you ONE shot at the system permission dialog; after denial, you can only redirect to Settings
- Permission state can change outside the app (system Settings); detect on every `AppLifecycleState.resumed`
- Treat the FCM token as a session artifact: valid only when user is logged in AND has granted permission
- Backend must handle stale tokens defensively (upsert on register, delete on FCM send errors)

## Details

### Setup

1. **Dependencies**: `firebase_core`, `firebase_messaging`, `flutter_local_notifications`
2. **FlutterFire CLI**: `dart pub global activate flutterfire_cli && flutterfire configure` — generates `firebase_options.dart`, configures native projects
3. **iOS extras**: Enable Push Notifications + Background Modes → Remote notifications in Xcode; upload APNs key in Firebase Console
4. **Android**: No extra steps if using `flutterfire configure`

### Initialization Pattern

```dart
@pragma('vm:entry-point')
Future<void> _firebaseMessagingBackgroundHandler(RemoteMessage message) async {
  await Firebase.initializeApp(options: DefaultFirebaseOptions.currentPlatform);
  // No UI work here — runs in separate isolate
}

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await Firebase.initializeApp(options: DefaultFirebaseOptions.currentPlatform);
  FirebaseMessaging.onBackgroundMessage(_firebaseMessagingBackgroundHandler);
  runApp(MyApp());
}
```

### Three Message States

| App State | Handler | Notes |
|---|---|---|
| Foreground | `FirebaseMessaging.onMessage` stream | No system notification shown by default — must use `flutter_local_notifications` |
| Background | `onBackgroundMessage` (top-level fn) | System tray notification shown automatically for `notification` payloads |
| Terminated | `getInitialMessage()` | Called on launch to check if app was opened via notification tap |

- `FirebaseMessaging.onMessageOpenedApp` — fires when user taps notification while app was in background

### Notification vs Data Payloads

- **`notification` payload**: System tray shown automatically in background/terminated; `onMessage` fires in foreground
- **`data`-only payload**: Always hits your handler, giving full control — no automatic system tray
- **Mixed**: Background shows automatically AND foreground handler fires

### Foreground Display with flutter_local_notifications

Must create `AndroidNotificationChannel` before showing notifications (required Android 8+). Initialize `FlutterLocalNotificationsPlugin`, then in `onMessage` listener call `.show()` with `NotificationDetails`.

### Permission Lifecycle (Critical)

#### State Machine

```
notDetermined → requestPermission() → authorized | denied
                                           ↕ (only via system Settings)
```

#### Key Rules

1. **Don't ask immediately on launch** — show pre-permission screen explaining value first
2. **iOS: one shot at system dialog** — after denial, `requestPermission()` silently returns `denied`; must direct user to `AppSettings.openAppSettings(type: AppSettingsType.notification)`
3. **Android 13+ (API 33)**: requires runtime `POST_NOTIFICATIONS` permission; `requestPermission()` handles it
4. **Detect changes on resume**: Use `WidgetsBindingObserver.didChangeAppLifecycleState` → re-check `getNotificationSettings()` on every `AppLifecycleState.resumed`

#### NotificationManager Pattern

```dart
class NotificationManager with WidgetsBindingObserver {
  AuthorizationStatus _lastKnownStatus = AuthorizationStatus.notDetermined;

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) _syncPermissionState();
  }

  Future<void> _syncPermissionState() async {
    final settings = await FirebaseMessaging.instance.getNotificationSettings();
    final newStatus = settings.authorizationStatus;
    if (newStatus == _lastKnownStatus) return;

    final wasAuth = _isAuthorized(_lastKnownStatus);
    final isAuth = _isAuthorized(newStatus);
    _lastKnownStatus = newStatus;

    if (!wasAuth && isAuth) await _registerToken();
    else if (wasAuth && !isAuth) await _unregisterToken();
  }
}
```

### Token Management Strategy

#### When to Register

1. After permission is granted (initial or re-enabled in Settings)
2. On `onTokenRefresh` (FCM rotates tokens periodically)
3. After user logs in (associate token with user)

#### When to Unregister + Delete

1. Permission revoked (detected on resume)
2. User logs out
3. User disables notifications in in-app settings

#### Unregister Pattern

```dart
Future<void> _unregisterToken() async {
  final token = await FirebaseMessaging.instance.getToken();
  if (token != null) await api.unregisterPushToken(token: token);
  await FirebaseMessaging.instance.deleteToken(); // Forces new token on next register
}
```

### Backend Design

**Table**: `push_tokens (token PK, user_id, platform, created_at, updated_at)`

Rules:
- **Upsert** on register — same token re-registered updates `user_id`/`updated_at`
- **Delete stale tokens** when FCM returns `messaging/registration-token-not-registered` on send
- **One token → one user** — on login, reassign if token exists for different user

### Lifecycle Summary Table

| Event | Action |
|---|---|
| App launch (logged in) | `_syncPermissionState()` |
| Permission granted | `_registerToken()` |
| Permission denied | Show rationale, offer Settings link |
| App resumes | `_syncPermissionState()` → register or unregister |
| `onTokenRefresh` | Re-register new token on backend |
| User logs in | `_registerToken()` with new user ID |
| User logs out | `_unregisterToken()` + `deleteToken()` |
| Backend send error | Delete token from DB |
| In-app toggle off | `_unregisterToken()` |

### Gotchas

- Background handler must be top-level — can't access app state or instance methods
- iOS simulator doesn't receive push notifications — test on real device
- Android 13+ needs runtime permission
- `deleteToken()` invalidates the old token; a new one is generated on next `getToken()` call

### Sending from Backend (FCM HTTP v1 API)

```
POST https://fcm.googleapis.com/v1/projects/{project_id}/messages:send
Authorization: Bearer {oauth2_token}
Body: { "message": { "token": "<fcm_token>", "notification": {...}, "data": {...} } }
```

Topic messaging: subscribe with `messaging.subscribeToTopic('news')`, target `"topic": "news"` instead of `"token"`.

## Related

- No related memories yet
