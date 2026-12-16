import 'dart:async';
import 'package:flutter/services.dart';

void prepareOrderAlert() {}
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
    await _orderAlertChannel.invokeMethod<void>('play');
  } on MissingPluginException {
    await SystemSound.play(SystemSoundType.alert);
    await HapticFeedback.vibrate();
  } on PlatformException {
    await SystemSound.play(SystemSoundType.alert);
    await HapticFeedback.vibrate();
  }
}
