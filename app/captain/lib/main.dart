import 'package:flutter/material.dart';
import 'package:flutter/foundation.dart';
import 'package:firebase_core/firebase_core.dart';
import 'src/app.dart';
import 'src/core/captain_api.dart';
import 'src/features/errors/error_screen.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  if (!kIsWeb &&
      (defaultTargetPlatform == TargetPlatform.android ||
          defaultTargetPlatform == TargetPlatform.iOS)) {
    await Firebase.initializeApp();
  }
  if (kReleaseMode) {
    final apiUrl = CaptainApi.baseUrl;
    if (apiUrl.isNotEmpty && Uri.tryParse(apiUrl)?.scheme != 'https') {
      throw StateError('Release builds require an HTTPS CAPTAIN_API_URL when an API is configured.');
    }
  }
  ErrorWidget.builder = (_) => const CaptainCrashFallback();
  runApp(const CaptainApp());
}
