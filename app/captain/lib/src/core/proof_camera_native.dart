import 'dart:typed_data';
import 'package:image_picker/image_picker.dart';

Future<Uint8List?> capturePackagePhoto() async {
  final photo = await ImagePicker().pickImage(
    source: ImageSource.camera,
    maxWidth: 1024,
    maxHeight: 1024,
    imageQuality: 60,
    requestFullMetadata: false,
  );
  return photo?.readAsBytes();
}
