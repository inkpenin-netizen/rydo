import 'package:geolocator/geolocator.dart';

enum CaptainLocationAccess { allowed, serviceOff, denied, deniedForever }

Future<CaptainLocationAccess> checkCaptainLocationAccess({
  bool requestPermission = false,
}) async {
  if (!await Geolocator.isLocationServiceEnabled()) {
    return CaptainLocationAccess.serviceOff;
  }
  var permission = await Geolocator.checkPermission();
  if (permission == LocationPermission.denied && requestPermission) {
    permission = await Geolocator.requestPermission();
  }
  if (permission == LocationPermission.deniedForever) {
    return CaptainLocationAccess.deniedForever;
  }
  return permission == LocationPermission.whileInUse ||
          permission == LocationPermission.always
      ? CaptainLocationAccess.allowed
      : CaptainLocationAccess.denied;
}

Future<Position> readCaptainPosition({bool requestPermission = false}) async {
  if (!await Geolocator.isLocationServiceEnabled()) {
    throw StateError('Turn on GPS to receive nearby orders.');
  }
  var permission = await Geolocator.checkPermission();
  if (permission == LocationPermission.denied && requestPermission) {
    permission = await Geolocator.requestPermission();
  }
  if (permission != LocationPermission.whileInUse &&
      permission != LocationPermission.always) {
    throw StateError('Allow location access to receive nearby orders.');
  }
  final position = await Geolocator.getCurrentPosition(
    locationSettings: const LocationSettings(
      accuracy: LocationAccuracy.high,
      timeLimit: Duration(seconds: 15),
    ),
  );
  if (position.accuracy > 200) {
    throw StateError(
      'Location accuracy is ${position.accuracy.round()} m. Going online requires accuracy within 200 m. Enable precise location or try a GPS-enabled phone.',
    );
  }
  if (DateTime.now().difference(position.timestamp).inSeconds > 120) {
    throw StateError(
      'Location is out of date. Refresh your location and try again.',
    );
  }
  return position;
}
