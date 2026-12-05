import 'dart:async';
import 'package:flutter/services.dart';

void prepareOrderAlert() {}

void playOrderAlert() {
  unawaited(SystemSound.play(SystemSoundType.alert));
  unawaited(HapticFeedback.vibrate());
}
