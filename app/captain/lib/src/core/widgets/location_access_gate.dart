import 'dart:async';
import 'package:flutter/material.dart';
import 'package:geolocator/geolocator.dart';
import '../captain_location.dart';

/// OS permissions remain user-controlled; signed-in work requires location.
class LocationAccessGate extends StatefulWidget {
  const LocationAccessGate({
    super.key,
    required this.child,
    required this.sessionToken,
    required this.onBlocked,
  });
  final Widget child;
  final String? Function() sessionToken;
  final Future<void> Function() onBlocked;
  @override
  State<LocationAccessGate> createState() => _LocationAccessGateState();
}

class _LocationAccessGateState extends State<LocationAccessGate>
    with WidgetsBindingObserver {
  Timer? _timer;
  StreamSubscription<ServiceStatus>? _services;
  String? _session;
  CaptainLocationAccess? _access;
  bool _checking = false, _foreground = true, _paused = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _timer = Timer.periodic(const Duration(seconds: 2), (_) => _check());
    WidgetsBinding.instance.addPostFrameCallback((_) => _check());
    try {
      _services = Geolocator.getServiceStatusStream().listen(
        (_) => _check(),
        onError: (_) {},
      );
    } catch (_) {
      /* Platforms without a service stream use polling. */
    }
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    _foreground = state == AppLifecycleState.resumed;
    if (_foreground) unawaited(_check());
  }

  Future<void> _check({bool request = false}) async {
    if (!mounted || !_foreground || _checking) return;
    final session = widget.sessionToken();
    if (session == null) {
      if (_session != null) {
        setState(() {
          _session = null;
          _access = null;
          _paused = false;
        });
      }
      return;
    }
    final first = _session != session;
    _checking = true;
    if (first) {
      setState(() {
        _session = session;
        _access = null;
        _paused = false;
      });
    }
    try {
      final access = await checkCaptainLocationAccess(
        requestPermission: first || request,
      );
      if (!mounted || widget.sessionToken() != session) return;
      setState(() => _access = access);
      if (access == CaptainLocationAccess.allowed) {
        _paused = false;
      } else if (!_paused) {
        await widget.onBlocked();
        if (mounted && widget.sessionToken() == session) _paused = true;
      }
    } catch (_) {
      if (mounted && widget.sessionToken() == session) {
        setState(() => _access = CaptainLocationAccess.denied);
      }
    } finally {
      _checking = false;
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    _services?.cancel();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final blocked =
        _session != null && _access != CaptainLocationAccess.allowed;
    return PopScope(
      canPop: !blocked,
      child: Stack(
        children: [
          ExcludeSemantics(
            excluding: blocked,
            child: IgnorePointer(ignoring: blocked, child: widget.child),
          ),
          if (blocked)
            Positioned.fill(
              child: Material(
                color: Theme.of(context).colorScheme.surface,
                child: SafeArea(
                  child: Center(
                    child: SingleChildScrollView(
                      padding: const EdgeInsets.all(24),
                      child: ConstrainedBox(
                        constraints: const BoxConstraints(maxWidth: 420),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Icon(Icons.location_on, size: 56),
                            const SizedBox(height: 16),
                            const Text(
                              'Location is required',
                              style: TextStyle(
                                fontSize: 24,
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                            const SizedBox(height: 12),
                            const Text(
                              'Keep device location on and allow location access while using the Captain app. New orders are paused when location is unavailable. After restoring access, go online again to receive orders.',
                              textAlign: TextAlign.center,
                            ),
                            const SizedBox(height: 16),
                            FilledButton(
                              onPressed: () => _check(request: true),
                              child: const Text('Allow location / Retry'),
                            ),
                            TextButton(
                              onPressed: () async {
                                try {
                                  if (_access ==
                                      CaptainLocationAccess.serviceOff) {
                                    await Geolocator.openLocationSettings();
                                  } else {
                                    await Geolocator.openAppSettings();
                                  }
                                } catch (_) {
                                  /* Retry remains available on web. */
                                }
                              },
                              child: const Text('Open settings'),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}
