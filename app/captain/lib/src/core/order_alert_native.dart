import 'dart:async';
import 'package:flutter/services.dart';

void prepareOrderAlert() {}

Future<String> testOrderAlert() async {
  try {
    final result = await _orderAlertChannel.invokeMapMethod<String, dynamic>('play');
    final volume = result?['notificationVolume'] ?? '?';
    final vibrator = result?['vibratorAvailable'] == true ? 'available' : 'unavailable';
    final tone = result?['toneStarted'] == true ? 'started' : 'failed';
    return 'Order tone: $tone; notification volume: $volume; vibrator: $vibrator.';
  } on MissingPluginException {
    return 'This app is missing the new order alert. Install the latest APK.';
  } on PlatformException catch (error) {
    return 'Order alert failed: ${error.message ?? error.code}';
  }
}
void playOrderDecision(bool accepted) {
  unawaited(
    SystemSound.play(accepted ? SystemSoundType.alert : SystemSoundType.click),
  );
  unawaited(
    accepted ? HapticFeedback.mediumImpact() : HapticFeedback.lightImpact(),
  );
}

void playOrderAlert() {
  unawaited(_playOrderAlert());
}

const _orderAlertChannel = MethodChannel('com.rydo.captain/order_alert');

Future<void> _playOrderAlert() async {
  try {
    await _orderAlertChannel.invokeMapMethod<String, dynamic>('play');
  } on MissingPluginException {
    await SystemSound.play(SystemSoundType.alert);
    await HapticFeedback.vibrate();
  } on PlatformException {
    await SystemSound.play(SystemSoundType.alert);
    await HapticFeedback.vibrate();
  }
}
