import { ChangeEvent, KeyboardEvent, useEffect, useRef, useState } from 'react';
import './App.css';
import { getTime } from './utils/getTime';
import logos from './assets/images/chatbot.png';
import send from './assets/images/send_plane_icon.svg';
import { RequiredActionFunctionToolCall } from 'openai/resources/beta/threads/runs/runs';
import { AssistantStream } from 'openai/lib/AssistantStream';
// @ts-expect-error - no types for this yet
import { AssistantStreamEvent } from 'openai/resources/beta/assistants/assistants';
import Markdown from 'react-markdown';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
interface MessageItem {
	id: number;
	user: { message: string; time: string };
	response?: { time?: string; content?: string };
}

interface PrevMessageItem {
	id: number;
	user: { message: string; time: string };
	response?: { time?: string; content?: string };
}

interface WeatherData {
	location?: string;
	temperature?: number;
	conditions?: string;
}

type MessageProps = {
	role: 'user' | 'assistant' | 'code';
	text: string;
	time: any;
	error: any;
};

function App() {
	const [weatherData, setWeatherData] = useState<WeatherData>({});
	const [userInput, setUserInput] = useState('');
	const [messages, setMessages] = useState<MessageProps[]>([]);
	const [inputDisabled, setInputDisabled] = useState(false);
	const [threadId, setThreadId] = useState('');
	// -----------------------------------------------------------
	const [message, setMessage] = useState('');
	const [state, setState] = useState<MessageItem[]>([]);
	const [disable, setDisable] = useState(false);
	const [loader, setLoader] = useState(false);
	const [prevmessage, setPrevmessage] = useState<PrevMessageItem[]>([]);
	const chatContainerRef: any = useRef(null);
	// const [server, setServer] = useState('');

	const [isServerEmpty, setServerEmpty] = useState(false);
	const [uploadedFile, setUploadedFile] = useState<File | null>(null);
	const [fileError, setFileError] = useState<string>('');
	const [uploadProgress, setUploadProgress] = useState<number>(0);
	const [isUploading, setIsUploading] = useState<boolean>(false);

	useEffect(() => {
		scrollToBottom();
	}, [state]);

	const simulateUploadProgress = () => {
		setIsUploading(true);
		setUploadProgress(0);

		const progressInterval = setInterval(() => {
			setUploadProgress((prevProgress) => {
				const randomIncrement = Math.random() * 1 + 5; // Random increment between 5-20%
				const newProgress = Math.min(
					prevProgress + randomIncrement,
					95
				); // Cap at 95% until completion

				if (newProgress >= 95) {
					clearInterval(progressInterval);
					return 95; // Stay at 95% until handleFileChange completes
				}

				return newProgress;
			});
		}, 200 + Math.random() * 300); // Random interval between 200-500ms

		return progressInterval;
	};

	const completeUploadProgress = () => {
		setUploadProgress(100);
		setTimeout(() => {
			setIsUploading(false);
			setUploadProgress(0);
		}, 1000); // Hide progress bar after 1 second
	};

	const scrollToBottom = () => {
		const divHeight = chatContainerRef.current.clientHeight;
		const currentDivHeight = chatContainerRef.current.scrollHeight;
		if (currentDivHeight > divHeight) {
			chatContainerRef.current.scrollTop = currentDivHeight;
		}
	};

	const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
		setUserInput(e.target.value);
	};

	const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
		if (e.key === 'Enter' && !e.shiftKey && !disable && userInput) {
			e.preventDefault();
			// Trigger submit
			handleSubmit(e);
		}

		// if (e.key === 'Enter' && !disable && userInput) {
		// 	handleSubmit(e);
		// }
	};

	const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
		const file = e.target.files?.[0];
		setFileError('');

		if (!file) {
			setUploadedFile(null);
			setIsUploading(false);
			setUploadProgress(0);
			return;
		}

		// Start progress simulation
		const progressInterval = simulateUploadProgress();

		// File validation
		const maxSizeInMB = 10;
		const maxSizeInBytes = maxSizeInMB * 1024 * 1024;
		const allowedTypes = [
			'image/jpeg',
			'image/jpg',
			'image/png',
			'image/gif',
			'image/webp',
			'application/pdf',
			'text/plain',
			'application/msword',
			'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
			'text/csv',
			'application/vnd.ms-excel',
			'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
		];

		// Check file size
		if (file.size > maxSizeInBytes) {
			clearInterval(progressInterval);
			setIsUploading(false);
			setUploadProgress(0);
			setFileError(`File size must be less than ${maxSizeInMB}MB`);
			e.target.value = '';
			return;
		}

		// Check file type
		if (!allowedTypes.includes(file.type)) {
			clearInterval(progressInterval);
			setIsUploading(false);
			setUploadProgress(0);
			setFileError(
				'File type not supported. Please upload images, PDF, text, or document files.'
			);
			e.target.value = '';
			return;
		}

		// INSERT_YOUR_CODE

		// Prepare FormData for file upload
		const formData = new FormData();
		formData.append('files', file);
		formData.append('user_id', threadId); // threadId as user_id

		try {
			const response = await fetch(
				'https://bloggr.ai:3013/upload/',
				{
					method: 'POST',
					body: formData,
				}
			);

			const data = await response.json();
			console.log(data, 'upload response');

			if (
				response.ok &&
				data?.message?.includes('uploaded for user')
			) {
				completeUploadProgress();

				setMessages((prevMessages) => [
					...prevMessages,
					{
						role: 'assistant',
						text: `✅ File "${file.name}" uploaded successfully! You can now ask questions about this file or include it in your blog generation process.`,
						time: getTime(),
						error: false,
					},
				]);

				// INSERT_YOUR_CODE
				// Call sendMessage to notify assistant of the uploaded file
				sendMessage(
					`I have uploaded a file named "${file.name}".`
				);
			} else {
				setIsUploading(false);
				setUploadProgress(0);
				setFileError(
					data?.message ||
						'File upload failed. Please try again.'
				);
				return;
			}
		} catch (error) {
			setIsUploading(false);
			setUploadProgress(0);
			setFileError('File upload failed. Please try again.');
			return;
		}

		// File validation passed - complete the progress
		setUploadedFile(file);
		completeUploadProgress();

		// Display success message
		console.log('File uploaded:', {
			name: file.name,
			size: file.size,
			type: file.type,
			lastModified: new Date(file.lastModified).toISOString(),
		});
	};

	const clearUploadedFile = () => {
		setUploadedFile(null);
		setFileError('');
		setIsUploading(false);
		setUploadProgress(0);
		// Clear the file input
		const fileInput = document.querySelector(
			'input[type="file"]'
		) as HTMLInputElement;
		if (fileInput) {
			fileInput.value = '';
		}
	};

	const isEmpty = Object.keys(weatherData).length === 0;

	useEffect(() => {
		scrollToBottom();
	}, [messages]);

	const functionCallHandler = async (
		call: RequiredActionFunctionToolCall,
		serverId: string,
		userId: string
	) => {
		const functionName = call?.function?.name;
		// console.log(call?.function?.name, 'call///////');

		if (functionName === 'getStaticServerMetrics') {
			console.log(call?.function?.name, 'call>>>>>>');

			// const args = JSON.parse(call.function.arguments);
			// const data = getWeather(args.location);
			// setWeatherData(data);
			// console.log(data, 'data');

			// return JSON.stringify(data);

			const response = await fetch(
				`${process.env.REACT_APP_SERVER_URL}/api/v1/chatbot/assistants/actions/callstatic`,
				{
					body: JSON.stringify({
						serverId: serverId,
						userId: userId,
					}),
					method: 'POST',
				}
			);
			console.log(response, 'response');

			if (response.ok) {
				return JSON.stringify({
					success: true,
					data: await response.json(),
				});
			}
		} else if (functionName === 'getDynamicServerMetrics') {
			// console.log(call?.function?.name, 'call');
			console.log(call?.function?.name, 'call>>>>>>>>>>');
			const args = JSON.parse(call.function.arguments);
			console.log(args, 'args>>>>>>>>>>');

			// const data = getWeather(args.location);
			// setWeatherData(data);
			// console.log(data, 'data');

			// return JSON.stringify(data);

			const response = await fetch(
				`${process.env.REACT_APP_SERVER_URL}/api/v1/chatbot/assistants/actions/calldynamic`,
				{
					method: 'POST',
					headers: {
						'Content-Type': 'application/json',
					},
					body: JSON.stringify({
						serverId: serverId,
						userId: userId,
						userQuery: args.userQuery,
						contentType: args.contentType,
						timeAskInQuery: args.timeAskInQuery,
						currentTime: args.currentTime,
					}),
				}
			);
			console.log(response, 'response');

			if (response.ok) {
				return JSON.stringify({
					success: true,
					data: await response.json(),
				});
			}
		} else if (functionName === 'is_file_exist') {
			setLoader(true);
			console.log(call?.function?.name, 'call');
			const args = JSON.parse(call.function.arguments);
			console.log(args, 'args>>>>>>>>>>');

			setDisable(false);

			// Check if a file is uploaded or not
			if (!uploadedFile) {
				setLoader(false);
				return JSON.stringify({
					success: false,
					data: 'false',
					message: 'No file uploaded',
				});
			}

			return JSON.stringify({
				success: true,
				data: 'true',
				message: 'File exists',
			});
		} else if (functionName === 'get_primary_keyword') {
			setLoader(true);
			// setDisable
			console.log(call?.function?.name, 'call');
			const args = JSON.parse(call.function.arguments);
			console.log(args, 'args>>>>>>>>>>');

			const response = await fetch(
				`${process.env.REACT_APP_SERVER_URL}/api/v1/chatbot/assistants/actions/get_primary_keyword`,
				{
					method: 'POST',
					headers: {
						'Content-Type': 'application/json',
					},
					body: JSON.stringify({
						keyword: args.keyword,
						country: args.country,
						reference_meaning: args.reference_meaning,
					}),
				}
			);
			console.log(response, 'response');

			if (response.ok) {
				setDisable(false);
				return JSON.stringify({
					success: true,
					data: await response.json(),
				});
			}
		} else if (functionName === 'set_primary_secondary_keyword') {
			setLoader(true);
			console.log(call?.function?.name, 'call');
			const args = JSON.parse(call.function.arguments);
			console.log(args, 'args>>>>>>>>>>');

			const response = await fetch(
				`${process.env.REACT_APP_SERVER_URL}/api/v1/chatbot/assistants/actions/set_primary_secondary_keyword`,
				{
					method: 'POST',
					headers: {
						'Content-Type': 'application/json',
					},
					body: JSON.stringify({
						primaryKeyword: args.primary_keyword,
						secondaryKeyword: args.secondary_keyword,
					}),
				}
			);
			console.log(response, 'response');

			if (response.ok) {
				setDisable(false);
				return JSON.stringify({
					success: true,
					data: await response.json(),
				});
			}
		} else if (functionName === 'get_regenerated_outline') {
			setLoader(true);
			console.log(call?.function?.name, 'call');
			const args = JSON.parse(call.function.arguments);
			console.log(args, 'args>>>>>>>>>>');

			const response = await fetch(
				`${process.env.REACT_APP_SERVER_URL}/api/v1/chatbot/assistants/actions/get_regenerated_outline`,
				{
					method: 'POST',
					headers: {
						'Content-Type': 'application/json',
					},
					body: JSON.stringify({
						threadId: threadId,
						feedback: args.feedback,
					}),
				}
			);
			console.log(response, 'response');

			if (response.ok) {
				setDisable(false);
				return JSON.stringify({
					success: true,
					data: await response.json(),
				});
			}
		} else if (functionName === 'find_keyword_info') {
			setLoader(true);
			console.log(call?.function?.name, 'call');
			const args = JSON.parse(call.function.arguments);
			console.log(args, 'args>>>>>>>>>>');

			const response = await fetch(
				`${process.env.REACT_APP_SERVER_URL}/api/v1/chatbot/assistants/actions/find_keyword_info`,
				{
					method: 'POST',
					headers: {
						'Content-Type': 'application/json',
					},
					body: JSON.stringify({
						keywords: args.keywords,
					}),
				}
			);
			console.log(response, 'response');

			if (response.ok) {
				setDisable(false);
				return JSON.stringify({
					success: true,
					data: await response.json(),
				});
			}
		} else if (functionName === 'get_title') {
			setLoader(true);
			console.log(call?.function?.name, 'call');
			const args = JSON.parse(call.function.arguments);
			console.log(args, 'args>>>>>>>>>>');

			const response = await fetch(
				`${process.env.REACT_APP_SERVER_URL}/api/v1/chatbot/assistants/actions/get_title`,
				{
					method: 'POST',
					headers: {
						'Content-Type': 'application/json',
					},
					body: JSON.stringify({
						topic: args.topic,
						primaryKeyword: args.primaryKeyword,
					}),
				}
			);
			console.log(response, 'response');

			if (response.ok) {
				setDisable(false);
				return JSON.stringify({
					success: true,
					data: await response.json(),
				});
			}
		} else if (functionName === 'reference_links') {
			setLoader(true);
			console.log(call?.function?.name, 'call');
			const args = JSON.parse(call.function.arguments);
			console.log(args, 'args>>>>>>>>>>');

			// const response = await fetch(
			// 	`${process.env.REACT_APP_SERVER_URL}/api/v1/chatbot/assistants/actions/reference_links`,
			// 	{
			// 		method: 'POST',
			// 		headers: {
			// 			'Content-Type': 'application/json',
			// 		},
			// 		body: JSON.stringify({
			// 			threadId: threadId,
			// 			keyword: args.keyword,
			// 			country: args.country,
			// 			reference_meaning: args.reference_meaning,
			// 		}),
			// 	}
			// );
			// console.log(response, 'response');

			// if (response.ok) {
			// 	setDisable(false);
			// 	return JSON.stringify({
			// 		success: true,
			// 		data: await response.json(),
			// 	});
			// }

			return JSON.stringify({
				success: true,
				data: 'reference_links',
			});
		} else if (functionName === 'get_reference_outline') {
			setLoader(true);
			console.log(call?.function?.name, 'call');
			const args = JSON.parse(call.function.arguments);
			console.log(args, 'args>>>>>>>>>>');

			const response = await fetch(
				`${process.env.REACT_APP_SERVER_URL}/api/v1/chatbot/assistants/actions/get_reference_outline`,
				{
					method: 'POST',
					headers: {
						'Content-Type': 'application/json',
					},
					body: JSON.stringify({
						title: args.title,
						primaryKeyword: args.primaryKeyword,
						threadId: threadId,
					}),
				}
			);
			console.log(response, 'response');

			if (response.ok) {
				setDisable(false);
				return JSON.stringify({
					success: true,
					data: await response.json(),
				});
			}
		} else if (functionName === 'add_interlinking') {
			setLoader(true);
			console.log(call?.function?.name, 'call');
			const args = JSON.parse(call.function.arguments);
			console.log(args, 'args>>>>>>>>>>');

			const response = await fetch(
				`${process.env.REACT_APP_SERVER_URL}/api/v1/chatbot/assistants/actions/add_interlinking`,
				{
					method: 'POST',
					headers: {
						'Content-Type': 'application/json',
					},
					body: JSON.stringify({
						links: args.links,
						threadId: threadId,
					}),
				}
			);
			console.log(response, 'response');

			if (response.ok) {
				setDisable(false);
				return JSON.stringify({
					success: true,
					data: await response.json(),
				});
			}
		} else if (functionName === 'create_blog') {
			setLoader(true);

			console.log(call?.function?.name, 'call');
			const args = JSON.parse(call.function.arguments);
			console.log(args, 'args>>>>>>>>>>');

			const response = await fetch(
				`${process.env.REACT_APP_SERVER_URL}/api/v1/chatbot/assistants/actions/create_blog`,
				{
					method: 'POST',
					headers: {
						'Content-Type': 'application/json',
					},
					body: JSON.stringify({
						threadId: threadId,
					}),
				}
			);
			console.log(response, 'response');

			const data = await response.json();
			if (data.message === 'success') {
				const getblog = await fetch(
					`${process.env.REACT_APP_SERVER_URL}/api/v1/chatbot/assistants/actions/get_blog`,
					{
						method: 'POST',
						headers: {
							'Content-Type': 'application/json',
						},
						body: JSON.stringify({
							threadId: threadId,
						}),
					}
				);

				const blogData = await getblog.json();
				console.log(blogData, 'blogData');

				setMessages((prevMessages) => [
					...prevMessages,
					{
						role: 'assistant',
						text: blogData.data,
						error: false,
						time: getTime(),
					},
				]);

				setDisable(false);
				setLoader(false);

				return JSON.stringify({
					success: true,
					data: blogData,
				});
			}
			if (response.ok) {
				return JSON.stringify({
					success: true,
					data: await response.json(),
				});
			}
		} else {
			handleRunFailed();
			return JSON.stringify({
				success: false,
				data: 'failed',
			});
		}
		// if (call?.function?.name !== 'get_weather') return;
	};

	const getWeather = (location: any) => {
		const randomTemperature =
			Math.floor(Math.random() * (80 - 50 + 1)) + 50;
		const randomConditionIndex = Math.floor(Math.random() * 5);
		const conditions = ['Cloudy', 'Sunny', 'Rainy', 'Snowy', 'Windy'];

		return {
			location: location,
			temperature: randomTemperature,
			unit: 'F',
			conditions: conditions[randomConditionIndex],
		};
	};

	useEffect(() => {
		const createThread = async () => {
			const res = await fetch(
				`${process.env.REACT_APP_SERVER_URL}/api/v1/chatbot/assistants/threads`,
				{
					method: 'POST',
				}
			);
			const data = await res.json();
			console.log(data);

			setThreadId(data.data.threadId);
		};
		createThread();
	}, []);

	const sendMessage = async (text: any) => {
		// console.log(server);
		// if (server === '') {
		// 	setServerEmpty(true);
		// 	setLoader(false);
		// 	handleRunCompleted();

		// 	setMessages((prevMessages) => [
		// 		...prevMessages,
		// 		{
		// 			role: 'assistant',
		// 			text: 'please select server',
		// 			error: true,
		// 			time: getTime(),
		// 		},
		// 	]);
		// 	return;
		// }

		let messageContent = text;

		// If there's an uploaded file, include file information in the message
		// if (uploadedFile) {
		// 	messageContent += `\n\n[File attached: ${
		// 		uploadedFile.name
		// 	} (${uploadedFile.type}, ${(
		// 		uploadedFile.size /
		// 		1024 /
		// 		1024
		// 	).toFixed(2)}MB)]`;
		// }

		const response = await fetch(
			`${process.env.REACT_APP_SERVER_URL}/api/v1/chatbot/assistants/threads/${threadId}/messages`,
			{
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
				},
				body: JSON.stringify({ content: messageContent }),
			}
		);

		if (response.body) {
			const stream = AssistantStream.fromReadableStream(
				response.body
			);
			handleReadableStream(stream);
		}
	};

	const submitActionResult = async (runId: any, toolCallOutputs: any) => {
		const response = await fetch(
			`${process.env.REACT_APP_SERVER_URL}/api/v1/chatbot/assistants/threads/${threadId}/actions`,
			{
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
				},
				body: JSON.stringify({
					runId: runId,
					toolCallOutputs: toolCallOutputs,
				}),
			}
		);
		if (response.body) {
			const stream = AssistantStream.fromReadableStream(
				response.body
			);
			handleReadableStream(stream);
		}
	};

	const handleSubmit = (e: any) => {
		setDisable(true);
		setLoader(true);
		e.preventDefault();
		if (!userInput.trim()) return;

		// Create user message text including file info if present
		let userMessageText = userInput;
		// if (uploadedFile) {
		// 	console.log(uploadedFile, 'uploadedFile>>>>>');
		// 	userMessageText += ` 📎 ${uploadedFile.name}`;
		// }

		setMessages((prevMessages) => [
			...prevMessages,
			{
				role: 'user',
				text: userMessageText,
				time: getTime(),
				error: false,
			},
		]);

		sendMessage(userInput);
		setUserInput('');

		// Clear the uploaded file after sending
		// if (uploadedFile) {
		// 	clearUploadedFile();
		// }

		scrollToBottom();
	};

	// textCreated - create new assistant message
	const handleTextCreated = () => {
		appendMessage('assistant', '');
	};

	// textDelta - append text to last assistant message
	const handleTextDelta = (delta: any) => {
		if (delta.value != null) {
			appendToLastMessage(delta.value);
		}
	};

	const handleRequiresAction = async (
		event: AssistantStreamEvent.ThreadRunRequiresAction
	) => {
		const serverId = 'cm7af94wd000116nz01i1t2ke';
		const UserId = 'ckof2x28a000001l2c3q4v9rt';

		const runId = event.data.id;
		const toolCalls =
			event.data.required_action.submit_tool_outputs.tool_calls;
		const toolCallOutputs = await Promise.all(
			toolCalls.map(async (toolCall: any) => {
				const result = await functionCallHandler(
					toolCall,
					serverId,
					UserId
				);
				return { output: result, tool_call_id: toolCall.id };
			})
		);
		console.log(toolCallOutputs, 'toolCallOutputs');

		setInputDisabled(true);
		submitActionResult(runId, toolCallOutputs);
	};

	const handleRunCompleted = () => {
		setDisable(false);
	};

	const handleRunFailed = () => {
		setDisable(false);
	};

	const handleReadableStream = (stream: AssistantStream) => {
		stream.on('textCreated', handleTextCreated);
		stream.on('textDelta', handleTextDelta);
		stream.on('event', (event) => {
			if (event.event === 'thread.run.requires_action')
				handleRequiresAction(event);
			if (event.event === 'thread.run.completed')
				handleRunCompleted();
		});
	};

	const appendToLastMessage = (text: any) => {
		setMessages((prevMessages) => {
			const lastMessage = prevMessages[prevMessages.length - 1];
			const updatedLastMessage = {
				...lastMessage,
				text: lastMessage.text + text,
			};
			return [...prevMessages.slice(0, -1), updatedLastMessage];
		});
	};

	const appendMessage = (role: any, text: any) => {
		const time = getTime();
		setMessages((prevMessages) => [
			...prevMessages,
			{ role, text, time, error: false },
		]);
		setLoader(false);
	};

	return (
		<>
			<div className='app-wrapper'>
				<div className='app-container'>
					<div className='chatbot-header'>
						<div className='left-header'>
							<img
								src={logos}
								alt='chatbot logo'
								className='chatbot-logo'
							/>

							<span className='chatbot-brand-text '>
								Bloggr AI - Personalized Blog
								Generator
							</span>
							<span className='active-dot'></span>
						</div>
					</div>
					<div
						className='chatbot-response'
						ref={chatContainerRef}
					>
						{messages.map((msg, index) => (
							<>
								<div
									key={index}
									className={`${
										msg.role === 'user'
											? 'ask-query chat'
											: 'ask-response content'
									}  ${
										msg.error ===
											true &&
										msg.role ===
											'assistant'
											? 'error'
											: ''
									}`}
									// dangerouslySetInnerHTML={{
									// 	__html: msg.text,
									// }}
								>
									<ReactMarkdown
										remarkPlugins={[
											remarkGfm,
										]}
									>
										{msg.text}
									</ReactMarkdown>
								</div>
								<p
									className={`${
										msg.role === 'user'
											? 'ask-query time'
											: 'ask-response time'
									}`}
								>
									{msg.time}
								</p>
							</>
						))}
						{loader && (
							<div className='message-row'>
								<span className='user-writing'>
									<span></span>
								</span>
							</div>
						)}
					</div>

					{fileError && (
						<div
							className='file-error'
							style={{
								color: '#ff4444',
								fontSize: '12px',
								marginBottom: '8px',
								padding: '4px 8px',
								backgroundColor: '#ffe6e6',
								borderRadius: '4px',
								border: '1px solid #ffcccc',
							}}
						>
							❌ {fileError}
						</div>
					)}
					{isUploading && (
						<div
							className='upload-progress-container'
							style={{
								marginBottom: '8px',
								padding: '8px',
								backgroundColor: '#f8fafc',
								borderRadius: '6px',
								border: '1px solid #e2e8f0',
								position: 'absolute',
								bottom: '11%',
								width: '100%',
							}}
						>
							<div
								style={{
									display: 'flex',
									justifyContent:
										'space-between',
									alignItems: 'center',
									marginBottom: '6px',
									fontSize: '12px',
									color: '#475569',
								}}
							>
								<span>
									📤 Uploading file...
								</span>
								<span>
									{Math.round(
										uploadProgress
									)}
									%
								</span>
							</div>
							<div
								className='progress-bar-background'
								style={{
									width: '100%',
									height: '6px',
									backgroundColor:
										'#e2e8f0',
									borderRadius: '3px',
									overflow: 'hidden',
								}}
							>
								<div
									className='progress-bar-fill'
									style={{
										height: '100%',
										backgroundColor:
											uploadProgress ===
											100
												? '#22c55e'
												: '#3b82f6',
										borderRadius: '3px',
										width: `${uploadProgress}%`,
										transition:
											'width 0.3s ease-in-out, background-color 0.3s ease-in-out',
									}}
								/>
							</div>
						</div>
					)}
					{uploadedFile && !fileError && !isUploading && (
						<div
							className='file-status'
							style={{
								color: '#22c55e',
								fontSize: '12px',
								marginBottom: '8px',
								padding: '4px 8px',
								backgroundColor: '#f0fdf4',
								borderRadius: '4px',
								border: '1px solid #bbf7d0',
								display: 'flex',
								justifyContent: 'space-between',
								alignItems: 'center',
								bottom: '11%',
								position: 'absolute',
								width: '100%',
							}}
						>
							<span>
								📎 File ready:{' '}
								{uploadedFile.name} (
								{(
									uploadedFile.size /
									1024 /
									1024
								).toFixed(2)}
								MB)
							</span>
							<button
								onClick={clearUploadedFile}
								style={{
									background: 'none',
									border: 'none',
									color: '#ef4444',
									cursor: 'pointer',
									fontSize: '14px',
									marginLeft: '8px',
									padding: '2px 4px',
								}}
								title='Remove file'
							>
								×
							</button>
						</div>
					)}

					<div className='chatbot-footer'>
						{/* File upload status and error display */}

						<textarea
							className='message'
							value={userInput}
							placeholder='Ask To Create Blog'
							onChange={(e) =>
								handleChange(e as any)
							}
							onKeyDown={handleKeyDown as any}
							minLength={10}
						/>
						<button
							onClick={handleSubmit}
							className='send-message'
							disabled={disable}
						>
							<img
								src={send}
								alt='send message icon'
							/>
						</button>

						<button
							type='button'
							className='svg-send-button'
							// onClick={handleSubmit}
							disabled={disable}
							style={{
								background: 'none',
								border: 'none',
								padding: '10px',
								marginLeft: '8px',
								cursor: 'pointer',
								position: 'relative',
								overflow: 'hidden',
							}}
							aria-label='Send message'
						>
							<input
								type='file'
								accept='image/*,application/pdf,text/plain,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
								style={{
									position: 'absolute',
									opacity: 0,
									top: 0,
									left: 0,
									width: '100%',
									height: '100%',
									zIndex: 1,
									fontSize: 0,
									cursor: 'pointer',
								}}
								onChange={handleFileChange}
								disabled={disable}
							/>

							<svg
								xmlns='http://www.w3.org/2000/svg'
								viewBox='0 0 640 640'
								style={{
									width: '30px',
									height: '30px',
									// fill: '#4F8CFF',
								}}
							>
								<path d='M352 173.3L352 384C352 401.7 337.7 416 320 416C302.3 416 288 401.7 288 384L288 173.3L246.6 214.7C234.1 227.2 213.8 227.2 201.3 214.7C188.8 202.2 188.8 181.9 201.3 169.4L297.3 73.4C309.8 60.9 330.1 60.9 342.6 73.4L438.6 169.4C451.1 181.9 451.1 202.2 438.6 214.7C426.1 227.2 405.8 227.2 393.3 214.7L352 173.3zM320 464C364.2 464 400 428.2 400 384L480 384C515.3 384 544 412.7 544 448L544 480C544 515.3 515.3 544 480 544L160 544C124.7 544 96 515.3 96 480L96 448C96 412.7 124.7 384 160 384L240 384C240 428.2 275.8 464 320 464zM464 488C477.3 488 488 477.3 488 464C488 450.7 477.3 440 464 440C450.7 440 440 450.7 440 464C440 477.3 450.7 488 464 488z' />
							</svg>
						</button>

						{/* <label htmlFor='avatar'>Upload File</label> */}
						<br />
					</div>
				</div>
			</div>
		</>
	);
}

export default App;
