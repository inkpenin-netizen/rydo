import 'package:flutter/material.dart';
import 'package:flutter/foundation.dart';
import 'src/app.dart';
import 'src/core/captain_api.dart';

void main() {
  if (kReleaseMode) {
    final apiUrl = CaptainApi.baseUrl;
    if (apiUrl.isEmpty || Uri.tryParse(apiUrl)?.scheme != 'https') {
      throw StateError('Release builds require an HTTPS CAPTAIN_API_URL.');
    }
  }
  runApp(const CaptainApp());
}
