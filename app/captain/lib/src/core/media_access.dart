import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:geolocator/geolocator.dart';

bool isMediaPermissionError(PlatformException error) {
  final code = error.code.toLowerCase();
  return code.contains('access') ||
      code.contains('permission') ||
      code.contains('restricted');
}

Future<void> showMediaAccessHelp(BuildContext context) => showDialog<void>(
  context: context,
  builder: (dialog) => AlertDialog(
    title: const Text('Camera or photo access needed'),
    content: const Text(
      'Allow camera or selected-photo access in your device settings, then try the upload again. You can choose only the images you want to share.',
    ),
    actions: [
      TextButton(
        onPressed: () => Navigator.pop(dialog),
        child: const Text('Cancel'),
      ),
      FilledButton(
        onPressed: () async {
          Navigator.pop(dialog);
          try {
            await Geolocator.openAppSettings();
          } catch (_) {
            /* Device/browser settings can be opened manually. */
          }
        },
        child: const Text('Open settings'),
      ),
    ],
  ),
);
