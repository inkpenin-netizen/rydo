import 'package:flutter/material.dart';
import 'package:geolocator/geolocator.dart';
import '../captain_api.dart';

class CurrentLocationCard extends StatefulWidget {
  const CurrentLocationCard({super.key});

  @override
  State<CurrentLocationCard> createState() => _CurrentLocationCardState();
}

class _CurrentLocationCardState extends State<CurrentLocationCard> {
  bool _busy = false;
  String _message = 'Tap to find your current location.';
  String? _address;
  bool _appSettings = false, _locationSettings = false;

  Future<void> _locate() async {
    setState(() {
      _busy = true;
      _address = null;
      _appSettings = _locationSettings = false;
      _message = 'Finding your location…';
    });
    try {
      if (!await Geolocator.isLocationServiceEnabled()) {
        _locationSettings = true;
        _message = 'Turn on device location, then try again.';
        return;
      }
      var permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied) {
        permission = await Geolocator.requestPermission();
      }
      if (permission == LocationPermission.deniedForever) {
        _appSettings = true;
        _message = 'Allow location access in app settings, then try again.';
        return;
      }
      if (permission != LocationPermission.always &&
          permission != LocationPermission.whileInUse) {
        _message = 'Location permission was not granted. Tap to try again.';
        return;
      }
      final position = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(
          accuracy: LocationAccuracy.high,
          timeLimit: Duration(seconds: 15),
        ),
      );
      await CaptainApi.instance.request('PUT', '/captain/location', {
        'latitude': position.latitude,
        'longitude': position.longitude,
        'accuracy': position.accuracy,
        'capturedAt': position.timestamp.toUtc().toIso8601String(),
      });
      CaptainApi.instance.locationStatus.value = position.accuracy <= 200
          ? 'Location updated for nearby orders.'
          : 'GPS accuracy is low. Move outdoors and try again.';
      _message =
          '${position.latitude.toStringAsFixed(6)}, '
          '${position.longitude.toStringAsFixed(6)}'
          '\nAccuracy: ±${position.accuracy.round()} m';
      try {
        final result = await CaptainApi.instance.request(
          'POST',
          '/captain/location/address',
          {'latitude': position.latitude, 'longitude': position.longitude},
        );
        _address = result?['address'] as String?;
        if (_address == null) _message += '\nNo street address found.';
      } on CaptainApiException catch (error) {
        _message += error.isNetwork
            ? '\nCould not load the address. Check your internet connection and refresh.'
            : '\n${error.message}';
        _message += '\nGPS location is still active.';
      } catch (_) {
        _message +=
            '\nCould not load the address. Tap refresh to try again. GPS location is still active.';
      }
    } catch (_) {
      _message = 'Could not get your location. Check GPS and try again.';
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => Card(
    child: Padding(
      padding: const EdgeInsets.all(12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          ValueListenableBuilder<String?>(
            valueListenable: CaptainApi.instance.locationStatus,
            builder: (context, status, _) =>
                status == null ? const SizedBox.shrink() : Text(status),
          ),
          ListTile(
            contentPadding: EdgeInsets.zero,
            leading: const Icon(Icons.my_location),
            title: const Text('Current location'),
            subtitle: Text(
              [if (_address != null) _address!, _message].join('\n'),
            ),
            trailing: IconButton(
              tooltip: 'Refresh location',
              onPressed: _busy ? null : _locate,
              icon: _busy
                  ? const SizedBox(
                      width: 20,
                      height: 20,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    )
                  : const Icon(Icons.refresh),
            ),
          ),
          if (_address != null) const Text('Google Maps'),
          if (_appSettings || _locationSettings)
            TextButton(
              onPressed: () async {
                if (_appSettings) {
                  await Geolocator.openAppSettings();
                } else {
                  await Geolocator.openLocationSettings();
                }
              },
              child: const Text('Open settings'),
            ),
        ],
      ),
    ),
  );
}
