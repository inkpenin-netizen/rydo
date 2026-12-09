import 'package:flutter/material.dart';
import '../../core/captain_locale.dart';
import '../../core/app_palette.dart';

enum CaptainErrorKind {
  applicationCrash,
  locationOff,
  network,
  permissionDenied,
  server,
  sessionExpired,
}

extension CaptainErrorDetails on CaptainErrorKind {
  String get title => switch (this) {
    CaptainErrorKind.applicationCrash => 'Something went wrong',
    CaptainErrorKind.locationOff => 'Location is turned off',
    CaptainErrorKind.network => 'No internet connection',
    CaptainErrorKind.permissionDenied => 'Location permission needed',
    CaptainErrorKind.server => 'Server is unavailable',
    CaptainErrorKind.sessionExpired => 'Session expired',
  };

  String get description => switch (this) {
    CaptainErrorKind.applicationCrash =>
      'Please reopen this screen. If the problem continues, contact support.',
    CaptainErrorKind.locationOff =>
      'Turn on your device location to use pickup and delivery navigation.',
    CaptainErrorKind.network => 'Check your connection and try again.',
    CaptainErrorKind.permissionDenied =>
      'Allow location access in your device settings to use navigation.',
    CaptainErrorKind.server =>
      'We could not reach the service. Please try again shortly.',
    CaptainErrorKind.sessionExpired =>
      'Sign in again to continue your deliveries.',
  };

  String get image => switch (this) {
    CaptainErrorKind.applicationCrash =>
      'assets/images/errors/application_crash.png',
    CaptainErrorKind.locationOff => 'assets/images/errors/location_off.png',
    CaptainErrorKind.network => 'assets/images/errors/network_error.png',
    CaptainErrorKind.permissionDenied =>
      'assets/images/errors/permission_denied.png',
    CaptainErrorKind.server => 'assets/images/errors/server_error.png',
    CaptainErrorKind.sessionExpired =>
      'assets/images/errors/session_expired.png',
  };
}

class CaptainErrorScreen extends StatelessWidget {
  const CaptainErrorScreen({super.key, required this.kind});

  final CaptainErrorKind kind;

  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: Colors.white,
    appBar: AppBar(
      backgroundColor: Colors.white,
      title: const CaptainText('MediRoute Captain'),
    ),
    body: SafeArea(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          children: [
            Expanded(
              child: Image.asset(
                kind.image,
                fit: BoxFit.contain,
                semanticLabel: kind.title,
              ),
            ),
            const SizedBox(height: 24),
            CaptainText(
              kind.title,
              textAlign: TextAlign.center,
              style: const TextStyle(
                fontSize: 25,
                fontWeight: FontWeight.w800,
                color: AppPalette.ink,
              ),
            ),
            const SizedBox(height: 10),
            CaptainText(
              kind.description,
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 16, color: AppPalette.navy),
            ),
            const SizedBox(height: 30),
            SizedBox(
              width: double.infinity,
              height: 54,
              child: FilledButton(
                onPressed: () {
                  if (kind == CaptainErrorKind.sessionExpired ||
                      kind == CaptainErrorKind.applicationCrash) {
                    Navigator.of(
                      context,
                    ).pushNamedAndRemoveUntil('/login', (_) => false);
                  } else {
                    Navigator.of(context).pop(true);
                  }
                },
                child: CaptainText(
                  kind == CaptainErrorKind.sessionExpired
                      ? 'Sign In'
                      : kind == CaptainErrorKind.applicationCrash
                      ? 'Start Again'
                      : 'Try Again',
                ),
              ),
            ),
          ],
        ),
      ),
    ),
  );
}

class CaptainCrashFallback extends StatelessWidget {
  const CaptainCrashFallback({super.key});

  @override
  Widget build(BuildContext context) => ColoredBox(
    color: Colors.white,
    child: Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Image.asset(CaptainErrorKind.applicationCrash.image, height: 180),
            const SizedBox(height: 12),
            CaptainText(
              CaptainErrorKind.applicationCrash.title,
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 20, fontWeight: FontWeight.bold),
            ),
          ],
        ),
      ),
    ),
  );
}
