import 'dart:js_interop';
import 'dart:async';

Timer? _repeat, _expiry;
Future<void> startOrderAlert(Duration duration) async {
  await stopOrderAlert();
  _play();
  _repeat = Timer.periodic(const Duration(milliseconds: 700), (_) => _play());
  _expiry = Timer(duration, stopOrderAlert);
}

Future<void> stopOrderAlert() async {
  _repeat?.cancel();
  _expiry?.cancel();
}

@JS('captainPrepareOrderAlert')
external void _prepare();

@JS('captainPlayOrderAlert')
external void _play();
@JS('captainPlayOrderDecision')
external void _decision(bool accepted);

void prepareOrderAlert() => _prepare();
Future<String> testOrderAlert() async {
  _prepare();
  _play();
  return 'Order alert tested.';
}

void playOrderAlert() => _play();
void playOrderDecision(bool accepted) => _decision(accepted);
