import 'package:flutter/material.dart';
import 'package:file_selector/file_selector.dart';
import 'package:image_picker/image_picker.dart';
import '../../core/widgets/auth_brand.dart';

const _blue = Color(0xFF075391);
const _ink = Color(0xFF080D30);
const _mint = Color(0xFF00D8C8);

class KycScreen extends StatefulWidget {
  const KycScreen({super.key});
  @override
  State<KycScreen> createState() => _KycScreenState();
}

class _KycScreenState extends State<KycScreen> {
  final Map<int, XFile> _files = {};
  static const titles = [
    'Identity Proof',
    'Driving Licence',
    'Vehicle RC',
    'Selfie Verification',
  ];
  static const details = [
    'Aadhaar / Voter ID',
    'Upload your licence',
    'Registration certificate',
    'Capture and verify your face',
  ];
  static const icons = [
    Icons.badge_outlined,
    Icons.contact_page_outlined,
    Icons.directions_car,
    Icons.add_a_photo_outlined,
  ];
  Future<void> _open(int index) async {
    final file = await Navigator.of(context).push<XFile>(
      MaterialPageRoute(
        builder: (_) => _DocumentPage(
          title: titles[index],
          index: index,
          initial: _files[index],
        ),
      ),
    );
    if (mounted && file != null) setState(() => _files[index] = file);
  }

  @override
  Widget build(BuildContext context) => _Page(
    children: [
      Image.asset(
        'assets/images/kyc/captain_kyc.png',
        height: 180,
        fit: BoxFit.contain,
      ),
      const _Title('Complete Your KYC'),
      const SizedBox(height: 8),
      const Text(
        'Verify your identity to activate\nyour Captain account',
        textAlign: TextAlign.center,
        style: TextStyle(color: _blue, fontSize: 17, height: 1.3),
      ),
      const SizedBox(height: 20),
      for (var i = 0; i < titles.length; i++)
        Padding(
          padding: const EdgeInsets.only(bottom: 12),
          child: Material(
            color: Colors.white,
            elevation: 3,
            shadowColor: const Color(0x4430B8DA),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(17),
              side: const BorderSide(color: Color(0xFFCEEFFB)),
            ),
            child: InkWell(
              onTap: () => _open(i),
              borderRadius: BorderRadius.circular(17),
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 7),
                child: Row(
                  children: [
                    Container(
                      width: 62,
                      height: 48,
                      decoration: BoxDecoration(
                        color: const Color(0xFFE4F5FA),
                        borderRadius: BorderRadius.circular(13),
                      ),
                      child: Icon(
                        icons[i],
                        color: const Color(0xFF009BC7),
                        size: 35,
                      ),
                    ),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            titles[i],
                            style: const TextStyle(
                              fontSize: 17,
                              color: _ink,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                          Text(
                            _files[i]?.name ?? details[i],
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              color: Color(0xFF646C7C),
                              fontSize: 14,
                            ),
                          ),
                        ],
                      ),
                    ),
                    Icon(
                      _files.containsKey(i)
                          ? Icons.check_circle_outline
                          : Icons.chevron_right,
                      color: _blue,
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      const SizedBox(height: 18),
      _Button(
        'Continue',
        Icons.arrow_forward,
        () => Navigator.of(context).pushNamed('/vehicle'),
      ),
    ],
  );
}

class _DocumentPage extends StatefulWidget {
  const _DocumentPage({required this.title, required this.index, this.initial});
  final String title;
  final int index;
  final XFile? initial;
  @override
  State<_DocumentPage> createState() => _DocumentPageState();
}

class _DocumentPageState extends State<_DocumentPage> {
  XFile? _file;
  int _size = 0;
  bool _busy = false;
  String? _error;
  @override
  void initState() {
    super.initState();
    _file = widget.initial;
    if (_file != null) _readSize();
  }

  Future<void> _readSize() async {
    final size = await _file!.length();
    if (mounted) setState(() => _size = size);
  }

  Future<void> _pick() async {
    if (_busy) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final file = widget.index == 3
          ? await ImagePicker().pickImage(
              source: ImageSource.camera,
              preferredCameraDevice: CameraDevice.front,
              imageQuality: 85,
            )
          : await openFile(
              acceptedTypeGroups: [
                const XTypeGroup(
                  label: 'Documents',
                  extensions: ['jpg', 'jpeg', 'png', 'pdf'],
                  mimeTypes: ['image/jpeg', 'image/png', 'application/pdf'],
                  uniformTypeIdentifiers: [
                    'public.jpeg',
                    'public.png',
                    'com.adobe.pdf',
                  ],
                ),
              ],
            );
      if (file == null) return;
      final size = await file.length();
      if (!mounted) return;
      if (size == 0 || size > 5 * 1024 * 1024) {
        setState(() => _error = 'Choose a valid file smaller than 5 MB.');
      } else {
        setState(() {
          _file = file;
          _size = size;
        });
      }
    } catch (_) {
      if (mounted) {
        setState(
          () => _error =
              'Could not open ${widget.index == 3 ? 'the camera' : 'the file'}. Please check access and try again.',
        );
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => _Page(
    children: [
      Image.asset(
        'assets/images/kyc/identity_proof.png',
        height: 170,
        fit: BoxFit.contain,
      ),
      const Row(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          SizedBox(width: 32, child: Divider(color: Color(0xFF91D5F5))),
          Flexible(
            child: Padding(
              padding: EdgeInsets.symmetric(horizontal: 12),
              child: Text(
                'KYC VERIFICATION',
                textAlign: TextAlign.center,
                style: TextStyle(
                  color: _blue,
                  letterSpacing: 1.8,
                  fontSize: 12,
                  fontWeight: FontWeight.w800,
                ),
              ),
            ),
          ),
          SizedBox(width: 32, child: Divider(color: Color(0xFF91D5F5))),
        ],
      ),
      const SizedBox(height: 4),
      _Title(widget.title),
      const SizedBox(height: 14),
      Text(
        widget.index == 3
            ? 'Take a clear selfie to\nverify your identity.'
            : 'Upload a valid ${widget.index == 0 ? 'government ID' : 'document'} to\nverify your identity.',
        textAlign: TextAlign.center,
        style: const TextStyle(color: _blue, fontSize: 15, height: 1.35),
      ),
      const SizedBox(height: 18),
      if (widget.index == 0)
        Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: const Color(0xFFF0F9FD),
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: const Color(0xFFD9F1FC)),
          ),
          child: const Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Accepted Documents',
                style: TextStyle(
                  color: _ink,
                  fontWeight: FontWeight.w800,
                  fontSize: 15,
                ),
              ),
              SizedBox(height: 10),
              Row(
                children: [
                  Icon(Icons.fingerprint, color: Color(0xFFEB7040), size: 35),
                  SizedBox(width: 6),
                  Expanded(
                    child: Text(
                      'Aadhaar Card',
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                  SizedBox(height: 30, child: VerticalDivider()),
                  Icon(
                    Icons.badge_outlined,
                    color: Color(0xFF009EC9),
                    size: 35,
                  ),
                  SizedBox(width: 6),
                  Expanded(
                    child: Text(
                      'Voter ID',
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      const SizedBox(height: 16),
      CustomPaint(
        foregroundPainter: _DashedBorder(),
        child: Material(
          color: const Color(0xFFEEF9FF),
          borderRadius: BorderRadius.circular(12),
          child: InkWell(
            onTap: _busy ? null : _pick,
            borderRadius: BorderRadius.circular(12),
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: 13),
              child: Column(
                children: [
                  Icon(
                    widget.index == 3
                        ? Icons.add_a_photo_outlined
                        : Icons.cloud_upload_outlined,
                    size: 40,
                    color: _blue,
                  ),
                  Text(
                    _busy
                        ? 'Opening…'
                        : widget.index == 3
                        ? 'Capture Selfie'
                        : 'Upload ${widget.title}',
                    style: const TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w800,
                      color: _ink,
                    ),
                  ),
                  Text(
                    widget.index == 3
                        ? 'Use your front camera'
                        : 'Choose a file from your device',
                    style: const TextStyle(
                      fontSize: 12,
                      color: Color(0xFF626C7D),
                    ),
                  ),
                  const SizedBox(height: 5),
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 3,
                    ),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(20),
                      border: Border.all(color: const Color(0xFFB6E4FC)),
                    ),
                    child: Text(
                      widget.index == 3
                          ? 'JPG • Max 5 MB'
                          : 'JPG, PNG or PDF • Max 5 MB',
                      style: const TextStyle(fontSize: 10),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
      if (_file != null)
        Padding(
          padding: const EdgeInsets.only(top: 12),
          child: Container(
            padding: const EdgeInsets.fromLTRB(10, 6, 2, 6),
            decoration: BoxDecoration(
              color: const Color(0xFFF3F9FC),
              borderRadius: BorderRadius.circular(14),
            ),
            child: Row(
              children: [
                const Icon(
                  Icons.insert_drive_file_outlined,
                  color: _blue,
                  size: 32,
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        _file!.name,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      Text(
                        '${(_size / (1024 * 1024)).toStringAsFixed(1)} MB',
                        style: const TextStyle(
                          fontSize: 11,
                          color: Colors.blueGrey,
                        ),
                      ),
                    ],
                  ),
                ),
                IconButton(
                  tooltip: 'Remove file',
                  onPressed: () => setState(() => _file = null),
                  icon: const Icon(Icons.close),
                ),
              ],
            ),
          ),
        ),
      if (_error != null)
        Padding(
          padding: const EdgeInsets.only(top: 10),
          child: Text(_error!, style: const TextStyle(color: Colors.red)),
        ),
      const SizedBox(height: 22),
      _Button('Upload & Continue', Icons.cloud_upload_outlined, () {
        if (_file == null) {
          setState(() => _error = 'Please select a file to continue.');
        } else {
          Navigator.of(context).pop(_file);
        }
      }),
    ],
  );
}

class _Page extends StatelessWidget {
  const _Page({required this.children});
  final List<Widget> children;
  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: Colors.white,
    body: SafeArea(
      child: LayoutBuilder(
        builder: (context, constraints) => SingleChildScrollView(
          child: ConstrainedBox(
            constraints: BoxConstraints(minHeight: constraints.maxHeight),
            child: Center(
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 440),
                child: Column(
                  children: [
                    Padding(
                      padding: const EdgeInsets.fromLTRB(16, 12, 16, 4),
                      child: Stack(
                        alignment: Alignment.center,
                        children: [
                          const SizedBox(
                            height: 48,
                            width: double.infinity,
                            child: Padding(
                              padding: EdgeInsets.symmetric(horizontal: 42),
                              child: FittedBox(
                                fit: BoxFit.scaleDown,
                                child: AuthBrand(),
                              ),
                            ),
                          ),
                          Align(
                            alignment: Alignment.centerRight,
                            child: IconButton.outlined(
                              tooltip: 'Back',
                              onPressed: () {
                                if (Navigator.of(context).canPop()) {
                                  Navigator.of(context).pop();
                                } else {
                                  Navigator.of(
                                    context,
                                  ).pushReplacementNamed('/registration');
                                }
                              },
                              style: IconButton.styleFrom(
                                side: const BorderSide(
                                  color: Color(0xFFC7EBFC),
                                ),
                                shape: RoundedRectangleBorder(
                                  borderRadius: BorderRadius.circular(12),
                                ),
                              ),
                              icon: const Icon(Icons.arrow_back, color: _blue),
                            ),
                          ),
                        ],
                      ),
                    ),
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 16),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: children,
                      ),
                    ),
                    const SizedBox(height: 24),
                    const SizedBox(
                      height: 65,
                      width: double.infinity,
                      child: CustomPaint(painter: _Waves()),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    ),
  );
}

class _Title extends StatelessWidget {
  const _Title(this.text);
  final String text;
  @override
  Widget build(BuildContext context) => Column(
    children: [
      Text(
        text,
        textAlign: TextAlign.center,
        style: const TextStyle(
          color: _ink,
          fontSize: 29,
          fontWeight: FontWeight.w900,
          height: 1.12,
          letterSpacing: -.8,
        ),
      ),
      Align(
        alignment: const Alignment(.65, 0),
        child: Container(
          width: 64,
          height: 5,
          decoration: BoxDecoration(
            color: _mint,
            borderRadius: BorderRadius.circular(9),
          ),
        ),
      ),
    ],
  );
}

class _Button extends StatelessWidget {
  const _Button(this.label, this.icon, this.onPressed);
  final String label;
  final IconData icon;
  final VoidCallback onPressed;
  @override
  Widget build(BuildContext context) => ClipRRect(
    borderRadius: BorderRadius.circular(17),
    child: Material(
      color: _blue,
      child: InkWell(
        onTap: onPressed,
        child: Stack(
          children: [
            const Positioned(
              right: -15,
              bottom: -35,
              child: SizedBox(
                width: 130,
                height: 60,
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    color: _mint,
                    borderRadius: BorderRadius.all(Radius.elliptical(90, 35)),
                  ),
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(icon, color: Colors.white, size: 27),
                  const SizedBox(width: 12),
                  Flexible(
                    child: Text(
                      label,
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 19,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    ),
  );
}

class _Waves extends CustomPainter {
  const _Waves();
  @override
  void paint(Canvas canvas, Size size) {
    final back = Path()
      ..moveTo(0, 16)
      ..cubicTo(size.width * .3, -12, size.width * .55, 88, size.width, 5)
      ..lineTo(size.width, size.height)
      ..lineTo(0, size.height)
      ..close();
    canvas.drawPath(back, Paint()..color = const Color(0xFFAAEDF5));
    final wave = Path()
      ..moveTo(0, 30)
      ..cubicTo(size.width * .3, -3, size.width * .52, 110, size.width, 16)
      ..lineTo(size.width, size.height)
      ..lineTo(0, size.height)
      ..close();
    canvas.drawPath(
      wave,
      Paint()
        ..shader = const LinearGradient(
          colors: [_blue, _mint],
        ).createShader(Offset.zero & size),
    );
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

class _DashedBorder extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final path = Path()
      ..addRRect(
        RRect.fromRectAndRadius(
          (Offset.zero & size).deflate(.5),
          const Radius.circular(12),
        ),
      );
    final paint = Paint()
      ..color = const Color(0xFF75CAFA)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1;
    for (final metric in path.computeMetrics()) {
      for (double d = 0; d < metric.length; d += 9) {
        canvas.drawPath(metric.extractPath(d, d + 5), paint);
      }
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
