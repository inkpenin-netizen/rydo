import 'dart:async';
import 'package:flutter/services.dart';

void prepareOrderAlert() {}

Future<void> startOrderAlert(Duration duration) async {
  try {
    await _orderAlertChannel.invokeMethod<void>(
      'start',
      duration.inMilliseconds,
    );
  } on MissingPluginException {
    playOrderAlert();
  } on PlatformException {
    playOrderAlert();
  }
}

Future<void> stopOrderAlert() async {
  try {
    await _orderAlertChannel.invokeMethod<void>('stop');
  } on MissingPluginException {
    // Older native builds do not have a continuous tone to stop.
  } on PlatformException {
    // The activity also stops the tone when it is paused or destroyed.
  }
}

Future<String> testOrderAlert() async {
  try {
    final result = await _orderAlertChannel.invokeMapMethod<String, dynamic>(
      'play',
    );
    final volume = result?['notificationVolume'] ?? '?';
    final vibrator = result?['vibratorAvailable'] == true
        ? 'available'
        : 'unavailable';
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
