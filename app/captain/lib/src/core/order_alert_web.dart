import 'dart:js_interop';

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
