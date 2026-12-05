import 'dart:js_interop';

@JS('captainPrepareOrderAlert')
external void _prepare();

@JS('captainPlayOrderAlert')
external void _play();

void prepareOrderAlert() => _prepare();
void playOrderAlert() => _play();
