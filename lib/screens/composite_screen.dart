import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'dart:typed_data';

class CompositeScreen extends StatefulWidget {
  const CompositeScreen({super.key});

  @override
  State<CompositeScreen> createState() => _CompositeScreenState();
}

class _CompositeScreenState extends State<CompositeScreen> {
  final _picker = ImagePicker();
  Uint8List? _imageBytes;
  bool _processing = false;

  Future<void> _pickImage() async {
    final file = await _picker.pickImage(source: ImageSource.gallery);
    if (file != null) {
      final bytes = await file.readAsBytes();
      setState(() => _imageBytes = bytes);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF5EFE6),
      appBar: AppBar(
        title: const Text('合成'),
        backgroundColor: const Color(0xFFF5EFE6),
        elevation: 0,
      ),
      body: Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            if (_imageBytes != null)
              ClipRRect(
                borderRadius: BorderRadius.circular(16),
                child: Image.memory(_imageBytes!, width: 300, height: 300, fit: BoxFit.cover),
              )
            else
              Container(
                width: 300,
                height: 300,
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(16),
                ),
                child: const Icon(Icons.auto_fix_high, size: 80, color: Colors.grey),
              ),
            const SizedBox(height: 24),
            if (_processing)
              const CircularProgressIndicator()
            else ...[
              ElevatedButton.icon(
                onPressed: _pickImage,
                icon: const Icon(Icons.photo_library),
                label: const Text('写真を選択'),
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFFB5651D),
                  foregroundColor: Colors.white,
                ),
              ),
              if (_imageBytes != null) ...[
                const SizedBox(height: 12),
                const Text('背景除去・合成機能はWeb版で利用可能です',
                    style: TextStyle(color: Colors.grey, fontSize: 12)),
              ],
            ],
          ],
        ),
      ),
    );
  }
}
