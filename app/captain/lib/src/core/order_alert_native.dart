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
  unawaited(SystemSound.play(SystemSoundType.alert));
  unawaited(HapticFeedback.vibrate());
}
