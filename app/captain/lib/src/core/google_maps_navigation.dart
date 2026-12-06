import 'google_maps_launcher.dart';

/// Builds a Google Maps directions link from the accepted order's destination.
/// Coordinates take priority over an address so similarly named shops do not
/// resolve to the wrong place.
Uri? googleMapsDirections(
  Map<String, dynamic>? destination, {
  bool allowPlaceSearch = false,
}) {
  if (destination == null) return null;
  final latitude = destination['latitude'] ?? destination['lat'];
  final longitude = destination['longitude'] ?? destination['lng'];
  String? target;
  if (latitude is num &&
      longitude is num &&
      latitude >= -90 &&
      latitude <= 90 &&
      longitude >= -180 &&
      longitude <= 180) {
    target = '$latitude,$longitude';
  } else {
    final address = '${destination['address'] ?? ''}'.trim();
    final area = '${destination['area'] ?? ''}'.trim();
    final city = '${destination['city'] ?? ''}'.trim();
    final name = '${destination['name'] ?? ''}'.trim();
    if (address.isEmpty && !allowPlaceSearch) return null;
    final parts = [
      if (address.isNotEmpty) address,
      if (area.isNotEmpty) area,
      if (city.isNotEmpty) city,
      if (name.isNotEmpty && address.isEmpty) name,
    ];
    if (parts.isEmpty) return null;
    target = parts.join(', ');
  }
  return Uri.https('www.google.com', '/maps/dir/', {
    'api': '1',
    'destination': target,
    'travelmode': 'driving',
    'dir_action': 'navigate',
  });
}

Future<bool> openGoogleMapsDirections(
  Map<String, dynamic>? destination, {
  bool allowPlaceSearch = false,
}) async {
  final uri = googleMapsDirections(
    destination,
    allowPlaceSearch: allowPlaceSearch,
  );
  if (uri == null) return false;
  return launchGoogleMaps(uri.toString());
}
